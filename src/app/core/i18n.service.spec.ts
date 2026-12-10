import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { FR } from '../i18n/fr';
import { EN } from '../i18n/en';

type Dict = { [k: string]: string | Dict };

function flatten(o: Dict, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(o)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') { out[key] = v; } else { flatten(v, key, out); }
  }
  return out;
}

describe('I18nService', () => {
  it('has the same keys in French and English', () => {
    expect(Object.keys(flatten(FR)).sort()).toEqual(Object.keys(flatten(EN)).sort());
  });

  it('switches language and interpolates parameters', () => {
    const s = TestBed.inject(I18nService);
    s.use('fr');
    expect(s.t('how.s6', { hours: 24 })).toContain('24 h');
    s.use('en');
    expect(s.t('how.s6', { hours: 24 })).toContain('24-hour');
  });

  it('returns the key when a translation is missing', () => {
    expect(TestBed.inject(I18nService).t('does.not.exist')).toBe('does.not.exist');
  });
});
