import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { PipExpression } from '../types';

export type RobotHeadMotion = 'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave';
export type RobotStatusTone = 'neutral' | 'error' | 'success' | 'warning';
export type RobotAntennaState = 'neutral' | 'error' | 'success' | 'active';

export interface RobotLiveState {
  active: boolean;
  source: 'login' | 'checkout' | null;
  expression: PipExpression;
  gazeX: number;
  gazeY: number;
  headMotion: RobotHeadMotion;
  motionNonce: number;
  message: string;
  tone: RobotStatusTone;
  antennaState?: RobotAntennaState;
  onTap?: () => void;
}

const INITIAL_ROBOT_STATE: RobotLiveState = {
  active: false,
  source: null,
  expression: 'idle',
  gazeX: 0,
  gazeY: 0,
  headMotion: 'none',
  motionNonce: 0,
  message: '',
  tone: 'neutral',
  antennaState: undefined,
  onTap: undefined,
};

interface RobotCompanionContextValue {
  robotState: RobotLiveState;
  updateRobotState: (patch: Partial<RobotLiveState>) => void;
  resetRobotState: (source?: 'login' | 'checkout') => void;
}

const RobotCompanionContext = createContext<RobotCompanionContextValue | null>(null);

export const RobotCompanionProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [robotState, setRobotState] = useState<RobotLiveState>(INITIAL_ROBOT_STATE);

  const updateRobotState = useCallback((patch: Partial<RobotLiveState>) => {
    setRobotState((prev) => {
      let changed = false;
      const keys = Object.keys(patch) as (keyof RobotLiveState)[];
      for (const k of keys) {
        if (prev[k] !== patch[k]) {
          changed = true;
          break;
        }
      }
      if (!changed) return prev;
      return { ...prev, ...patch };
    });
  }, []);

  const resetRobotState = useCallback((source?: 'login' | 'checkout') => {
    setRobotState((prev) => {
      if (source && prev.source && prev.source !== source) return prev;
      if (!prev.active && prev.source === null && prev.expression === 'idle') return prev;
      return INITIAL_ROBOT_STATE;
    });
  }, []);

  const value = useMemo(
    () => ({ robotState, updateRobotState, resetRobotState }),
    [robotState, updateRobotState, resetRobotState]
  );

  return (
    <RobotCompanionContext.Provider value={value}>
      {children}
    </RobotCompanionContext.Provider>
  );
};

export function useRobotCompanion() {
  const ctx = useContext(RobotCompanionContext);
  if (!ctx) {
    return {
      robotState: INITIAL_ROBOT_STATE,
      updateRobotState: () => {},
      resetRobotState: () => {},
    };
  }
  return ctx;
}
