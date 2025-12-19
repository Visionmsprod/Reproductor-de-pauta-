
export type FileType = 'music' | 'ad';

export interface PlaylistItem {
  id: string;
  originalFile: File;
  newName: string;
  type: FileType;
  index: number;
}

export interface MixerSettings {
  songsPerAd: number;
  adsPerInterval: number;
  shuffleMusic: boolean;
  shuffleAds: boolean;
  prefixDigits: number;
}
