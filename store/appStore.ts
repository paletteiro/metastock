import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { deleteThumb } from '../lib/uploadThumb';

export type MediaType = 'photo' | 'video' | 'vector' | 'png';
export type StatusType = 'idle' | 'processing' | 'done' | 'error';

export interface MediaFile {
  id: string;
  uri: string;
  name: string;
  size: number;
  type: MediaType;
  mimeType?: string;
}

export interface MetadataResult {
  id: string;
  fileId: string;
  file: MediaFile;
  title: string;
  description: string;
  category: string;
  keywords: string[];
  keywordScores: Record<string, number>;
  colors: string[];
  modelRelease: boolean;
  propertyRelease: boolean;
  score: number;
  platforms: string[];
  createdAt: Date;
  status: StatusType;
  batchId?: string;
}

function rowToResult(row: any): MetadataResult {
  return {
    id: row.id,
    fileId: row.file_id,
    file: row.file as MediaFile,
    title: row.title,
    description: row.description,
    category: row.category,
    keywords: row.keywords ?? [],
    keywordScores: row.keyword_scores ?? {},
    colors: row.colors ?? [],
    modelRelease: row.model_release,
    propertyRelease: row.property_release,
    score: row.score,
    platforms: row.platforms ?? [],
    createdAt: new Date(row.created_at),
    status: row.status as StatusType,
    batchId: row.batch_id ?? undefined,
  };
}

interface AppStore {
  // Upload
  pendingFiles: MediaFile[];
  addFiles: (files: MediaFile[]) => void;
  removeFile: (id: string) => void;
  clearPending: () => void;

  // Results
  results: MetadataResult[];
  loadResults: () => Promise<void>;
  addResult: (result: MetadataResult) => Promise<void>;
  updateResult: (id: string, partial: Partial<MetadataResult>) => void;
  deleteResult: (id: string) => void;
  clearResults: () => void;

  // Active result for detail view
  activeResultId: string | null;
  setActiveResult: (id: string | null) => void;

  // Generation state
  isGenerating: boolean;
  generationProgress: number;
  setGenerating: (val: boolean) => void;
  setProgress: (val: number) => void;
}

export const useAppStore = create<AppStore>()(
  persist(
  (set) => ({
  pendingFiles: [],
  addFiles: (files) =>
    set((s) => ({ pendingFiles: [...s.pendingFiles, ...files] })),
  removeFile: (id) =>
    set((s) => ({ pendingFiles: s.pendingFiles.filter((f) => f.id !== id) })),
  clearPending: () => set({ pendingFiles: [] }),

  results: [],

  loadResults: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    const { data, error } = await supabase
      .from('results')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error || !data) return;
    const dbResults = data.map(rowToResult);
    const dbIds = new Set(dbResults.map((r) => r.id));
    set((s) => {
      // Keep local-only results (not yet synced to DB) + DB results
      const localOnly = s.results.filter((r) => !dbIds.has(r.id));
      return { results: [...dbResults, ...localOnly] };
    });
  },

  addResult: async (result) => {
    set((s) => ({ results: [result, ...s.results] }));

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      console.error('[addResult] no session, skipping insert');
      return;
    }
    const { error } = await supabase.from('results').insert({
      id: result.id,
      user_id: session.user.id,
      file_id: result.fileId,
      file: result.file,
      title: result.title,
      description: result.description,
      category: result.category,
      keywords: result.keywords,
      keyword_scores: result.keywordScores,
      colors: result.colors,
      model_release: result.modelRelease,
      property_release: result.propertyRelease,
      score: result.score,
      platforms: result.platforms,
      created_at: result.createdAt.toISOString(),
      status: result.status,
      batch_id: result.batchId ?? null,
    });
    if (error) console.error('[addResult] insert failed:', error.message, error.details, error.hint);
  },

  updateResult: (id, partial) => {
    set((s) => ({
      results: s.results.map((r) => (r.id === id ? { ...r, ...partial } : r)),
    }));

    const updates: Record<string, any> = {};
    if (partial.title !== undefined) updates.title = partial.title;
    if (partial.description !== undefined) updates.description = partial.description;
    if (partial.keywords !== undefined) updates.keywords = partial.keywords;
    if (partial.keywordScores !== undefined) updates.keyword_scores = partial.keywordScores;
    if (partial.colors !== undefined) updates.colors = partial.colors;
    if (partial.platforms !== undefined) updates.platforms = partial.platforms;
    if (partial.modelRelease !== undefined) updates.model_release = partial.modelRelease;
    if (partial.propertyRelease !== undefined) updates.property_release = partial.propertyRelease;
    if (partial.score !== undefined) updates.score = partial.score;
    if (partial.status !== undefined) updates.status = partial.status;

    if (Object.keys(updates).length > 0) {
      supabase.from('results').update(updates).eq('id', id).then(({ error }) => {
        if (error) console.error('[appStore] update error:', error.message);
      });
    }
  },

  deleteResult: (id) => {
    // Grab user + result before removing from state
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) deleteThumb(user.id, id);
    });
    set((s) => ({ results: s.results.filter((r) => r.id !== id) }));
    supabase.from('results').delete().eq('id', id).then(({ error }) => {
      if (error) console.error('[appStore] delete error:', error.message);
    });
  },

  clearResults: () => {
    set({ results: [] });
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      // Delete DB rows
      const { error } = await supabase.from('results').delete().eq('user_id', user.id);
      if (error) console.error('[appStore] clearResults error:', error.message);
      // Delete all storage thumbs for this user
      const { data: files } = await supabase.storage.from('media-thumbs').list(user.id);
      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`);
        await supabase.storage.from('media-thumbs').remove(paths);
      }
    });
  },

  activeResultId: null,
  setActiveResult: (id) => set({ activeResultId: id }),

  isGenerating: false,
  generationProgress: 0,
  setGenerating: (val) => set({ isGenerating: val }),
  setProgress: (val) => set({ generationProgress: val }),
  }),
  {
    name: 'metastock-results-v2',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: (state) => ({
      results: state.results.map((r) => ({
        ...r,
        file: {
          ...r.file,
          // Keep https:// (Supabase) and data: URIs; strip blob:/file:// which don't survive reload
          uri: (r.file.uri?.startsWith('https://') || r.file.uri?.startsWith('data:'))
            ? r.file.uri
            : '',
        },
      })),
    }),
    onRehydrateStorage: () => (state) => {
      if (state?.results) {
        state.results = state.results.map((r) => ({
          ...r,
          createdAt: new Date(r.createdAt),
        }));
      }
    },
  }
));
