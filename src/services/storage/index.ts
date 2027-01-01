import { LocalStorageAdapter } from './LocalStorageAdapter';
import { StorageAdapter } from './StorageAdapter';

export const storage: StorageAdapter = new LocalStorageAdapter();
export type { StorageAdapter };
