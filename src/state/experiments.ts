import { useSyncExternalStore } from "react";
import {
  getPublicExperiments,
  type PublicExperimentEntryDTO,
  type PublicExperimentsDTO,
} from "../lib/api";

interface ExperimentState {
  loading: boolean;
  loadedAt: number | null;
  experiments: Record<string, PublicExperimentEntryDTO>;
}

const initialState: ExperimentState = {
  loading: false,
  loadedAt: null,
  experiments: {},
};

let state: ExperimentState = initialState;
let inFlight: Promise<PublicExperimentsDTO> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(patch: Partial<ExperimentState>) {
  state = {
    ...state,
    ...patch,
  };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

export function useExperimentsState() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export async function loadExperiments(options: { force?: boolean } = {}) {
  if (!options.force && inFlight) {
    return inFlight;
  }

  if (!options.force && state.loadedAt) {
    return {
      experiments: state.experiments,
    } satisfies PublicExperimentsDTO;
  }

  setState({ loading: true });

  inFlight = getPublicExperiments()
    .then((response) => {
      setState({
        loading: false,
        loadedAt: Date.now(),
        experiments: response.experiments,
      });
      return response;
    })
    .catch((error) => {
      setState({ loading: false });
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function getExperimentVariant(key: string) {
  return state.experiments[key]?.variant ?? null;
}

export function getExperimentConfig<T extends Record<string, unknown> = Record<string, unknown>>(
  key: string,
): T | null {
  const config = state.experiments[key]?.config;
  if (!config) {
    return null;
  }
  return config as T;
}

export function useExperiment<T extends Record<string, unknown> = Record<string, unknown>>(
  key: string,
) {
  const snapshot = useExperimentsState();
  const entry = snapshot.experiments[key];
  return {
    variant: entry?.variant ?? null,
    config: (entry?.config ?? null) as T | null,
    loading: snapshot.loading,
    loadedAt: snapshot.loadedAt,
  };
}
