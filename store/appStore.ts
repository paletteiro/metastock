import { create } from 'zustand';
import { supabase } from '../lib/supabase';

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
  colors: string[];
  modelRelease: boolean;
  propertyRelease: boolean;
  score: number;
  platforms: string[];
  createdAt: Date;
  status: StatusType;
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
    colors: row.colors ?? [],
    modelRelease: row.model_release,
    propertyRelease: row.property_release,
    score: row.score,
    platforms: row.platforms ?? [],
    createdAt: new Date(row.created_at),
    status: row.status as StatusType,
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
  addResult: (result: MetadataResult) => void;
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

export const useAppStore = create<AppStore>((set) => ({
  pendingFiles: [],
  addFiles: (files) =>
    set((s) => ({ pendingFiles: [...s.pendingFiles, ...files] })),
  removeFile: (id) =>
    set((s) => ({ pendingFiles: s.pendingFiles.filter((f) => f.id !== id) })),
  clearPending: () => set({ pendingFiles: [] }),

  results: [],

  loadResults: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('results')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error || !data) return;
    set({ results: data.map(rowToResult) });
  },

  addResult: (result) => {
    set((s) => ({ results: [result, ...s.results] }));

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      return supabase.from('results').insert({
        id: result.id,
        user_id: user.id,
        file_id: result.fileId,
        file: result.file,
        title: result.title,
        description: result.description,
        category: result.category,
        keywords: result.keywords,
        colors: result.colors,
        model_release: result.modelRelease,
        property_release: result.propertyRelease,
        score: result.score,
        platforms: result.platforms,
        created_at: result.createdAt.toISOString(),
        status: result.status,
      }).then(({ error }) => {
        if (error) console.error('[appStore] insert error:', error.message);
      });
    });
  },

  updateResult: (id, partial) => {
    set((s) => ({
      results: s.results.map((r) => (r.id === id ? { ...r, ...partial } : r)),
    }));

    const updates: Record<string, any> = {};
    if (partial.title !== undefined) updates.title = partial.title;
    if (partial.description !== undefined) updates.description = partial.description;
    if (partial.keywords !== undefined) updates.keywords = partial.keywords;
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
    set((s) => ({ results: s.results.filter((r) => r.id !== id) }));
    supabase.from('results').delete().eq('id', id).then(({ error }) => {
      if (error) console.error('[appStore] delete error:', error.message);
    });
  },

  clearResults: () => {
    set({ results: [] });
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      return supabase.from('results').delete().eq('user_id', user.id).then(({ error }) => {
        if (error) console.error('[appStore] clearResults error:', error.message);
      });
    });
  },

  activeResultId: null,
  setActiveResult: (id) => set({ activeResultId: id }),

  isGenerating: false,
  generationProgress: 0,
  setGenerating: (val) => set({ isGenerating: val }),
  setProgress: (val) => set({ generationProgress: val }),
}));
