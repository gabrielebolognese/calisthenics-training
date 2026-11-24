import type { HandstandState } from '../plan/progression';
import type { Facts } from '../plan/sessions';
import type { StagedState, StateMap } from './rules';

export function deriveFacts(states: StateMap): Facts {
  const oneLeg = states.plancheOneLeg as StagedState;
  const hs = states.handstand as HandstandState;
  return {
    plancheSwitched: oneLeg.reached,
    chestToWall: hs.lastEndedBy === 'shoulders',
  };
}
