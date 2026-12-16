export interface Region {
  code: string;
  name: string;
}

export interface District {
  code: string;
  name: string;
  regionCode: string;
}
