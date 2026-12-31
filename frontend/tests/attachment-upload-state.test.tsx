import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { uploadEach } from '../src/shared/components/feed/attachmentUpload';
import { UploadStatusBadge } from '../src/shared/components/feed/UploadStatusBadge';

afterEach(cleanup);

const file = (name: string) => new File(['x'], name);

describe('첨부파일 업로드 상태', () => {
  it('한 건이 실패해도 나머지를 올리고 실패한 파일을 돌려준다', async () => {
    const [a, b, c] = [file('a.txt'), file('b.txt'), file('c.txt')];
    const upload = vi.fn(async (target: File) => {
      if (target === b) throw new Error('용량 초과');
      return target.name;
    });

    await expect(uploadEach([a, b, c], upload)).resolves.toEqual({ uploaded: ['a.txt', 'c.txt'], failed: [b] });
  });

  it('다시 올릴 때 이미 올라간 파일은 건너뛴다', async () => {
    const a = file('a.txt');
    const upload = vi.fn(async () => 'ok');

    await uploadEach([a], upload);
    await uploadEach([a], upload);

    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('대기 → 실패 → 재시도 → 완료를 보여 주고 재시도 결과를 알려 준다', async () => {
    const a = file('a.txt');
    const onRetried = vi.fn();
    const upload = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue('ok');
    render(<UploadStatusBadge file={a} />);
    expect(screen.getByText('대기')).toBeInTheDocument();

    await act(async () => { await uploadEach([a], upload, onRetried); });
    expect(screen.getByText('실패')).toBeInTheDocument();

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'a.txt 업로드 재시도' })); });
    expect(screen.getByText('완료')).toBeInTheDocument();
    expect(onRetried).toHaveBeenCalledWith('ok', a);
  });
});
