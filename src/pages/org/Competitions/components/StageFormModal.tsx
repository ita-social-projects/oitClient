import type { District, Region } from '@shared/models/location';
import type {
  CreateStageRequest,
  StageResponse,
  StageScope,
  UpdateStageRequest,
} from '@shared/models/stage';
import { STAGE_SCOPES } from '@shared/models/stage';
import { locationService } from '@shared/services/locationService';
import { stageService } from '@shared/services/stageService';
import {
  toIsoRangeAndDescription,
  toLocalDatetimeInputValue,
  validateDateRange,
} from '@utils/dateUtils';
import { GRADE_OPTIONS, isTargetingScope } from '@utils/stageTargeting';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { BaseModalDialog } from './BaseModalDialog';
import { DateRangeFields } from './DateRangeFields';
import styles from './Stages.module.scss';

interface StageFormModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSuccess: (stage: StageResponse) => void;
  readonly onConflict?: () => void;
  readonly competitionId: number;
  readonly competitionDates: {
    dateStart: string;
    dateFinish: string;
  };
  readonly initialStage: StageResponse | null;
  readonly existingStages: StageResponse[];
}

const TITLE_MIN_LENGTH = 3;
const TITLE_MAX_LENGTH = 255;

const getTitleErrorKey = (
  title: string,
  existingStages: StageResponse[],
  initialStage: StageResponse | null
): string | null => {
  const trimmed = title.trim();
  if (!trimmed) return 'stages.validation.titleRequired';
  if (trimmed.length < TITLE_MIN_LENGTH) return 'stages.validation.titleMinLength';
  if (trimmed.length > TITLE_MAX_LENGTH) return 'stages.validation.titleMaxLength';

  const normalized = trimmed.toLowerCase();
  const isDuplicate = existingStages.some(
    (s) => s.id !== initialStage?.id && s.title.toLowerCase() === normalized
  );
  return isDuplicate ? 'stages.validation.titleExists' : null;
};

const getDistrictErrorKey = (scope: StageScope, targetDistrictCode: string): string | null =>
  isTargetingScope(scope) && !targetDistrictCode ? 'stages.validation.districtRequired' : null;

const getGradeErrorKey = (
  scope: StageScope,
  minGrade: string,
  maxGrade: string
): string | null => {
  if (!isTargetingScope(scope) || !minGrade || !maxGrade) return null;
  return Number(minGrade) > Number(maxGrade) ? 'stages.validation.minGradeGreaterThanMax' : null;
};

const getDistrictPlaceholderKey = (
  selectedRegionCode: string,
  districtsLoading: boolean
): string => {
  if (!selectedRegionCode) return 'stages.targeting.districtSelectRegionFirst';
  if (districtsLoading) return 'stages.targeting.loadingDistricts';
  return 'stages.targeting.districtPlaceholder';
};

export const StageFormModal: React.FC<StageFormModalProps> = ({
  open,
  onClose,
  onSuccess,
  onConflict,
  competitionId,
  competitionDates,
  initialStage,
  existingStages,
}) => {
  const { t } = useTranslation('admin');
  const isEditMode = Boolean(initialStage);

  const [title, setTitle] = useState('');
  const [scope, setScope] = useState<StageScope>('CITY');
  const [dateStart, setDateStart] = useState('');
  const [dateFinish, setDateFinish] = useState('');
  const [description, setDescription] = useState('');
  const [sortPosition, setSortPosition] = useState<number | undefined>(undefined);

  const [selectedRegionCode, setSelectedRegionCode] = useState('');
  const [targetDistrictCode, setTargetDistrictCode] = useState('');
  const [minGrade, setMinGrade] = useState('');
  const [maxGrade, setMaxGrade] = useState('');

  const [regions, setRegions] = useState<Region[]>([]);
  const [regionsLoading, setRegionsLoading] = useState(false);
  const [regionsError, setRegionsError] = useState<string | null>(null);

  const [districts, setDistricts] = useState<District[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const [districtsError, setDistrictsError] = useState<string | null>(null);

  const [titleError, setTitleError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [districtError, setDistrictError] = useState<string | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const districtRequestIdRef = useRef(0);

  const loadRegions = useCallback(async () => {
    setRegionsLoading(true);
    setRegionsError(null);
    try {
      const data = await locationService.getRegions();
      setRegions(data);
    } catch {
      setRegionsError(t('stages.targeting.loadRegionsError'));
    } finally {
      setRegionsLoading(false);
    }
  }, [t]);

  const loadDistricts = useCallback(
    async (regionCode: string) => {
      const requestId = ++districtRequestIdRef.current;
      setDistrictsLoading(true);
      setDistrictsError(null);
      try {
        const data = await locationService.getDistricts(regionCode);
        if (requestId !== districtRequestIdRef.current) return;
        setDistricts(data);
      } catch {
        if (requestId !== districtRequestIdRef.current) return;
        setDistricts([]);
        setDistrictsError(t('stages.targeting.loadDistrictsError'));
      } finally {
        if (requestId === districtRequestIdRef.current) {
          setDistrictsLoading(false);
        }
      }
    },
    [t]
  );

  const usedScopes = React.useMemo(
    () =>
      existingStages
        .filter((s) => !initialStage || s.id !== initialStage.id)
        .map((s) => s.scope),
    [existingStages, initialStage]
  );

  useEffect(() => {
    if (!open) return;

    let initialScope: StageScope;
    let initialRegion = '';

    if (initialStage) {
      initialScope = initialStage.scope;
      initialRegion = initialStage.targetRegionCode ?? '';
      setTitle(initialStage.title);
      setScope(initialStage.scope);
      setDateStart(toLocalDatetimeInputValue(initialStage.dateStart));
      setDateFinish(toLocalDatetimeInputValue(initialStage.dateFinish));
      setDescription(initialStage.description || '');
      setSortPosition(initialStage.sortPosition);
      setSelectedRegionCode(initialRegion);
      setTargetDistrictCode(initialStage.targetDistrictCode ?? '');
      setMinGrade(initialStage.minGrade != null ? String(initialStage.minGrade) : '');
      setMaxGrade(initialStage.maxGrade != null ? String(initialStage.maxGrade) : '');
    } else {
      initialScope = STAGE_SCOPES.find((s) => !usedScopes.includes(s)) || 'CITY';
      setTitle('');
      setScope(initialScope);
      setDateStart(toLocalDatetimeInputValue(competitionDates.dateStart));
      setDateFinish(toLocalDatetimeInputValue(competitionDates.dateFinish));
      setDescription('');
      setSortPosition(undefined);
      setSelectedRegionCode('');
      setTargetDistrictCode('');
      setMinGrade('');
      setMaxGrade('');
      setDistricts([]);
    }

    setTitleError(null);
    setDateError(null);
    setScopeError(null);
    setDistrictError(null);
    setGradeError(null);
    setRegionsError(null);
    setDistrictsError(null);

    if (isTargetingScope(initialScope)) {
      void loadRegions();
      if (initialRegion) {
        void loadDistricts(initialRegion);
      } else {
        setDistricts([]);
      }
    } else {
      setDistricts([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialStage?.id]);

  const handleScopeChange = (nextScope: StageScope) => {
    setScope(nextScope);
    if (scopeError) setScopeError(null);

    if (!isTargetingScope(nextScope)) {
      districtRequestIdRef.current += 1;
      setSelectedRegionCode('');
      setTargetDistrictCode('');
      setMinGrade('');
      setMaxGrade('');
      setDistricts([]);
      setDistrictError(null);
      setGradeError(null);
      setDistrictsError(null);
    } else if (regions.length === 0 && !regionsLoading) {
      void loadRegions();
    }
  };

  const handleRegionChange = (nextRegionCode: string) => {
    setSelectedRegionCode(nextRegionCode);
    setTargetDistrictCode('');
    setDistrictError(null);
    setDistrictsError(null);

    if (nextRegionCode) {
      void loadDistricts(nextRegionCode);
    } else {
      districtRequestIdRef.current += 1;
      setDistricts([]);
      setDistrictsLoading(false);
    }
  };

  const validate = (): boolean => {
    const errorKeys = {
      title: getTitleErrorKey(title, existingStages, initialStage),
      scope: usedScopes.includes(scope) ? 'stages.validation.scopeAlreadyExists' : null,
      district: getDistrictErrorKey(scope, targetDistrictCode),
      grade: getGradeErrorKey(scope, minGrade, maxGrade),
    };

    const translate = (key: string | null) => (key ? t(key) : null);
    setTitleError(translate(errorKeys.title));
    setScopeError(translate(errorKeys.scope));
    setDistrictError(translate(errorKeys.district));
    setGradeError(translate(errorKeys.grade));

    const hasFieldErrors = Object.values(errorKeys).some(Boolean);

    const stageDateErr = validateDateRange({
      dateStart,
      dateFinish,
      parentDateStart: competitionDates.dateStart,
      parentDateFinish: competitionDates.dateFinish,
      emptyError: t('stages.validation.datesRequired'),
      finishBeforeStartError: t('stages.validation.dateFinishAfterStart'),
      outOfBoundsError: ({ start, finish }) =>
        t('stages.validation.datesOutOfCompetitionBounds', { start, finish }),
    });
    setDateError(stageDateErr);

    return !hasFieldErrors && !stageDateErr;
  };

  const handleFormSubmit = async () => {
    try {
      const stageDatesPayload = toIsoRangeAndDescription(dateStart, dateFinish, description);
      const targetingPayload = isTargetingScope(scope)
        ? {
            targetDistrictCode: targetDistrictCode || null,
            minGrade: minGrade ? Number(minGrade) : null,
            maxGrade: maxGrade ? Number(maxGrade) : null,
          }
        : {
            targetDistrictCode: null,
            minGrade: null,
            maxGrade: null,
          };

      if (isEditMode && initialStage) {
        const payload: UpdateStageRequest = {
          title: title.trim(),
          description: stageDatesPayload.trimmedDesc,
          dateStart: stageDatesPayload.isoStart,
          dateFinish: stageDatesPayload.isoFinish,
          scope,
          sortPosition: sortPosition ?? initialStage.sortPosition,
          version: initialStage.version,
          ...targetingPayload,
        };
        const updated = await stageService.updateStage(competitionId, initialStage.id, payload);
        toast.success(t('stages.validation.updateSuccess'));
        onSuccess(updated);
        onClose();
      } else {
        const payload: CreateStageRequest = {
          title: title.trim(),
          description: stageDatesPayload.trimmedDesc,
          dateStart: stageDatesPayload.isoStart,
          dateFinish: stageDatesPayload.isoFinish,
          scope,
          ...targetingPayload,
        };
        const created = await stageService.createStage(competitionId, payload);
        toast.success(t('stages.validation.createSuccess'));
        onSuccess(created);
        onClose();
      }
    } catch (err: any) {
      if (err?.response?.status === 409) {
        toast.error(t('stages.validation.conflictError'));
        onConflict?.();
        onClose();
      } else {
        const backendMessage = err?.response?.data?.message;
        toast.error(backendMessage || t('stages.validation.loadError'));
      }
    }
  };

  return (
    <BaseModalDialog
      open={open}
      title={isEditMode ? t('stages.modal.editTitle') : t('stages.modal.createTitle')}
      onClose={onClose}
      onSubmit={handleFormSubmit}
      validate={validate}
      cancelText={t('stages.modal.cancelButton')}
      submitText={isEditMode ? t('stages.modal.saveButton') : t('stages.modal.createButton')}
      savingText={t('stages.modal.saving')}
    >
      {/* Title */}
      <div className={styles.fieldGroup}>
        <label htmlFor="stage-title" className={styles.fieldLabel}>
          {t('stages.modal.titleLabel')}
          <span className={styles.requiredAsterisk}>*</span>
        </label>
        <input
          id="stage-title"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
          }}
          placeholder={t('stages.modal.titlePlaceholder')}
          className={`${styles.input} ${titleError ? styles.inputInvalid : ''}`}
          maxLength={255}
        />
        {titleError && <span className={styles.fieldError}>{titleError}</span>}
      </div>

      {/* Scope */}
      <div className={styles.fieldGroup}>
        <label htmlFor="stage-scope" className={styles.fieldLabel}>
          {t('stages.modal.scopeLabel')}
          <span className={styles.requiredAsterisk}>*</span>
        </label>
        <select
          id="stage-scope"
          value={scope}
          onChange={(e) => handleScopeChange(e.target.value as StageScope)}
          className={`${styles.select} ${scopeError ? styles.inputInvalid : ''}`}
        >
          {STAGE_SCOPES.map((sc) => {
            const isUsed = usedScopes.includes(sc);
            return (
              <option key={sc} value={sc} disabled={isUsed}>
                {t(`stages.scope.${sc}`)} {isUsed ? t('stages.modal.scopeUsed') : ''}
              </option>
            );
          })}
        </select>
        {scopeError && <span className={styles.fieldError}>{scopeError}</span>}
      </div>

      {/* Targeting Section (CITY & DISTRICT only) */}
      {isTargetingScope(scope) && (
        <div className="mb-4 p-3.5 rounded-lg bg-gray-50 border border-gray-200 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-600">
            {t('stages.targeting.sectionTitle')}
          </div>

          {scope === 'CITY' && (
            <p className="text-xs text-sky-700 bg-sky-50 border border-sky-100 rounded-md px-2.5 py-1.5">
              {t('stages.targeting.cityHint')}
            </p>
          )}

          {/* Region */}
          <div>
            <label htmlFor="stage-region" className={styles.fieldLabel}>
              {t('stages.targeting.regionLabel')}
              <span className={styles.requiredAsterisk}>*</span>
            </label>
            <select
              id="stage-region"
              value={selectedRegionCode}
              onChange={(e) => handleRegionChange(e.target.value)}
              disabled={regionsLoading}
              className={styles.select}
            >
              <option value="">
                {regionsLoading
                  ? t('stages.targeting.loadingRegions')
                  : t('stages.targeting.regionPlaceholder')}
              </option>
              {regions.map((region) => (
                <option key={region.code} value={region.code}>
                  {region.name}
                </option>
              ))}
            </select>
            {regionsError && (
              <div className="flex items-center gap-2 mt-1">
                <span className={styles.fieldError}>{regionsError}</span>
                <button
                  type="button"
                  onClick={() => void loadRegions()}
                  className="text-xs text-blue-600 hover:underline cursor-pointer"
                >
                  {t('general.retry')}
                </button>
              </div>
            )}
          </div>

          {/* District */}
          <div>
            <label htmlFor="stage-district" className={styles.fieldLabel}>
              {t('stages.targeting.districtLabel')}
              <span className={styles.requiredAsterisk}>*</span>
            </label>
            <select
              id="stage-district"
              value={targetDistrictCode}
              onChange={(e) => {
                setTargetDistrictCode(e.target.value);
                if (districtError) setDistrictError(null);
              }}
              disabled={!selectedRegionCode || districtsLoading}
              className={`${styles.select} ${districtError ? styles.inputInvalid : ''}`}
            >
              <option value="">
                {t(getDistrictPlaceholderKey(selectedRegionCode, districtsLoading))}
              </option>
              {districts.map((district) => (
                <option key={district.code} value={district.code}>
                  {district.name}
                </option>
              ))}
            </select>
            {districtError && <span className={styles.fieldError}>{districtError}</span>}
            {districtsError && (
              <div className="flex items-center gap-2 mt-1">
                <span className={styles.fieldError}>{districtsError}</span>
                <button
                  type="button"
                  onClick={() => selectedRegionCode && void loadDistricts(selectedRegionCode)}
                  className="text-xs text-blue-600 hover:underline cursor-pointer"
                >
                  {t('general.retry')}
                </button>
              </div>
            )}
          </div>

          {/* Grade Range */}
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="stage-min-grade" className={styles.fieldLabel}>
                  {t('stages.targeting.minGradeLabel')}
                </label>
                <select
                  id="stage-min-grade"
                  value={minGrade}
                  onChange={(e) => {
                    setMinGrade(e.target.value);
                    if (gradeError) setGradeError(null);
                  }}
                  className={`${styles.select} ${gradeError ? styles.inputInvalid : ''}`}
                >
                  <option value="">{t('stages.targeting.noGradeLimit')}</option>
                  {GRADE_OPTIONS.map((grade) => (
                    <option key={grade} value={String(grade)}>
                      {t('stages.targeting.gradeOption', { grade })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="stage-max-grade" className={styles.fieldLabel}>
                  {t('stages.targeting.maxGradeLabel')}
                </label>
                <select
                  id="stage-max-grade"
                  value={maxGrade}
                  onChange={(e) => {
                    setMaxGrade(e.target.value);
                    if (gradeError) setGradeError(null);
                  }}
                  className={`${styles.select} ${gradeError ? styles.inputInvalid : ''}`}
                >
                  <option value="">{t('stages.targeting.noGradeLimit')}</option>
                  {GRADE_OPTIONS.map((grade) => (
                    <option key={grade} value={String(grade)}>
                      {t('stages.targeting.gradeOption', { grade })}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {gradeError && <span className={styles.fieldError}>{gradeError}</span>}
          </div>
        </div>
      )}

      {/* Dates */}
      <DateRangeFields
        idPrefix="stage"
        startLabel={t('stages.modal.dateStartLabel')}
        finishLabel={t('stages.modal.dateFinishLabel')}
        dateError={dateError}
        onClearError={() => setDateError(null)}
        dateStart={dateStart}
        dateFinish={dateFinish}
        onChangeStart={setDateStart}
        onChangeFinish={setDateFinish}
      />

      {/* Sort Position (Edit mode only) */}
      {isEditMode && (
        <div className={styles.fieldGroup}>
          <label htmlFor="stage-sort-position" className={styles.fieldLabel}>
            {t('stages.modal.sortPositionLabel')}
          </label>
          <input
            id="stage-sort-position"
            type="number"
            min={1}
            className={styles.input}
            value={sortPosition ?? ''}
            onChange={(e) => setSortPosition(Number(e.target.value) || 1)}
          />
        </div>
      )}

      {/* Description */}
      <div className={styles.fieldGroup}>
        <label htmlFor="stage-description" className={styles.fieldLabel}>
          {t('stages.modal.descriptionLabel')}
        </label>
        <textarea
          id="stage-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('stages.modal.descriptionPlaceholder')}
          className={styles.textarea}
        />
      </div>
    </BaseModalDialog>
  );
};

export default StageFormModal;
