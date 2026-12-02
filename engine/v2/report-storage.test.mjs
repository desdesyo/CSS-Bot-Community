import test from 'node:test';
import assert from 'node:assert/strict';
import {reportDateFolder, datedReportPath} from './report-storage.mjs';

test('uses UTC date folders for stable chronological storage', () => {
  assert.equal(reportDateFolder('2026-12-02T15:37:29.340Z'), '2026-12-02');
});
test('routes every report category into its own date folder', () => {
  for (const category of ['30','logs','bugs','points','screenshots']) {
    assert.equal(datedReportPath(category,'2026-12-02','report.json'),
      'logs/by-date/2026-12-02/'+category+'/report.json');
  }
  assert.equal(datedReportPath('screenshots','2026-12-02','batch/01-image.jpg'),
    'logs/by-date/2026-12-02/screenshots/batch/01-image.jpg');
});
test('rejects unsafe dates, categories and traversal paths', () => {
  assert.throws(() => datedReportPath('unknown','2026-12-02','x.json'), /Unknown report category/);
  assert.throws(() => datedReportPath('bugs','2026-99-99','x.json'), /Invalid report date/);
  assert.throws(() => datedReportPath('bugs','2026-12-02','../x.json'), /Invalid report filename/);
});
