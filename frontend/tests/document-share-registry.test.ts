import { describe, expect, it } from 'vitest';
import { getDocumentShare, registerDocumentShare } from '../src/shared/components/document-share/documentShareRegistry';

describe('document share registry', () => {
  it('returns undefined for an unregistered document type', () => {
    expect(getDocumentShare('NOPE_DOC')).toBeUndefined();
  });

  it('returns the registered entry for its document type', () => {
    const Renderer = () => null;
    registerDocumentShare('TEST_DOC', { label: '시험 문서', Renderer });
    expect(getDocumentShare('TEST_DOC')).toEqual({ label: '시험 문서', Renderer });
  });
});
