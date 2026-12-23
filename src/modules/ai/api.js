import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import {HelperModule} from '../browser'

export const AI_API = { credits: 'api/ai/credits', run: feature => `api/ai/run/${feature}` };

// Whether ZenxPOS AI is on for the store (set by ZenxPOS per store, sent at sign-in and with each
// permission refresh as user.aiEnabled). A session from before the server sent it counts as on;
// the server still refuses runs when AI is off.
export function useAiEnabled() {
  return useSelector(state => state.auth.user?.aiEnabled) !== false;
}

// ZenxPOS AI calls: today's credits, and running a feature (which takes its credits).
export function useAiApi() {
  const { getMethod, postMethod } = HelperModule();
  return useMemo(() => ({
    credits: async () => (await getMethod(AI_API.credits))?.data,
    run: async (feature, body) => (await postMethod(AI_API.run(feature), body ?? {}))?.data,
  }), [getMethod, postMethod]);
}
