declare module 'korean-lunar-calendar' {
  export interface LunarDateInfo {
    year: number;
    month: number;
    day: number;
    intercalation: boolean;
  }

  export interface SolarDateInfo {
    year: number;
    month: number;
    day: number;
  }

  export interface KoreanGapja {
    year: string;
    month: string;
    day: string;
    intercalation: string;
  }

  export default class KoreanLunarCalendar {
    setSolarDate(year: number, month: number, day: number): boolean;
    setLunarDate(year: number, month: number, day: number, intercalation: boolean): boolean;
    getLunarCalendar(): LunarDateInfo;
    getSolarCalendar(): SolarDateInfo;
    getKoreanGapja(): KoreanGapja;
  }
}
