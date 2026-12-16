import { keccak256, stringToHex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
// Deliberately reproducible public test fixtures. No private funds or secrets.
export const demoRoles = ['demo-owner', 'boss', 'worker-research', 'worker-summary', 'worker-translation', 'auditor'];
export function publicActor(role) {
  if (!demoRoles.includes(role)) throw Error('Unknown demo role');
  return privateKeyToAccount(keccak256(stringToHex('mumuAP/veil-agent-pay:97:public-demo:v1:' + role)));
}
