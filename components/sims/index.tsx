'use client';

import { CodeFlowSim } from './code-flow';
import { GitBranchSim } from './git-branch';
import { GitFlowSim } from './git-flow';
import { HttpFlowSim } from './http-flow';
import { SqlJoinSim } from './sql-join';

export const SIM_TITLES: Record<string, string> = {
  'git-flow': 'Staging, commit, push',
  'git-branch': 'Branches and HEAD',
  'sql-join': 'JOIN visualizer',
  'code-flow': 'Step through the code',
  'http-flow': 'An HTTP request, step by step',
};

export function Simulation({ name }: { name: string }) {
  switch (name) {
    case 'git-flow': return <GitFlowSim />;
    case 'git-branch': return <GitBranchSim />;
    case 'sql-join': return <SqlJoinSim />;
    case 'code-flow': return <CodeFlowSim />;
    case 'http-flow': return <HttpFlowSim />;
    default: return null;
  }
}
