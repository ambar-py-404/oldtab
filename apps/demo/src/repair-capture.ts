import type { RepairCapture } from './studio-protocol.js';

export const repairCapture: RepairCapture | null = {
  "baselineSha256": "f6980641848e880edcca9c9301e6f59f0aabae8c2e5e2a8144835a52093a664e",
  "baselineReportSha256": "d72fcfdf13381c7b0d0a10fc51f8fa0b53bba362e2caee1ae9967b2462fa1d1d",
  "contractSha256": "333c6aab33e214ed36d05f048c66535e8ef2e7a1bcfaf49a93b187b77877ef61",
  "control": {
    "proposal": {
      "baselineSha256": "f6980641848e880edcca9c9301e6f59f0aabae8c2e5e2a8144835a52093a664e",
      "ops": [
        {
          "op": "replace",
          "path": "/missing",
          "value": "retain"
        },
        {
          "op": "replace",
          "path": "/objects",
          "value": "mergeLeaves"
        },
        {
          "op": "replace",
          "path": "/legacyDefaults",
          "value": "skipImplicit"
        },
        {
          "op": "replace",
          "path": "/explicitEmpty",
          "value": "ignore"
        }
      ],
      "schemaVersion": "oldtab-repair/1"
    },
    "proposalSha256": "5e2df229e5831562b9077f2b0efd41ec408fd2f679c7a1f47da3d53000796c21",
    "reportSha256": "942b03c3b3a54a8159ab98a361e9bdca262f5262e0f14e790098ebfdebf4896c"
  },
  "accepted": {
    "proposal": {
      "baselineSha256": "f6980641848e880edcca9c9301e6f59f0aabae8c2e5e2a8144835a52093a664e",
      "ops": [
        {
          "op": "replace",
          "path": "/missing",
          "value": "retain"
        },
        {
          "op": "replace",
          "path": "/objects",
          "value": "mergeLeaves"
        },
        {
          "op": "replace",
          "path": "/legacyDefaults",
          "value": "skipImplicit"
        }
      ],
      "schemaVersion": "oldtab-repair/1"
    },
    "proposalSha256": "2c186a342ccd96fe4ce671fec55dedf5bc7b6f697b07857b325a13934ea1d338",
    "reportSha256": "96d7c89eab5911dfbc1b52ee556092a9afee69a7c3536c8cb4c57b481dbf3b33",
    "model": "gpt-6.2-sol",
    "effort": "medium",
    "attempt": 1
  }
};
