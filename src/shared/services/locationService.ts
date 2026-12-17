import { axiosInstance } from '@shared/api/axiosInstance';
import type { District, Region } from '@shared/models/location';

let regionsCache: Region[] | null = null;
const districtsCache = new Map<string, District[]>();

export const locationService = {
  getRegions: async (): Promise<Region[]> => {
    if (regionsCache) {
      return regionsCache;
    }
    const { data } = await axiosInstance.get<Region[]>('/api/v1/regions');
    regionsCache = data;
    return data;
  },

  getDistricts: async (regionCode: string): Promise<District[]> => {
    const cached = districtsCache.get(regionCode);
    if (cached) {
      return cached;
    }
    const { data } = await axiosInstance.get<District[]>('/api/v1/districts', {
      params: { regionCode },
    });
    districtsCache.set(regionCode, data);
    return data;
  },

  clearCache: (): void => {
    regionsCache = null;
    districtsCache.clear();
  },
};
