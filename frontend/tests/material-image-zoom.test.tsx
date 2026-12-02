import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MaterialImageZoomDialog, ZOOM_MAX } from '../src/pages/co/master/materials/image/MaterialImageZoomDialog';
import type { MaterialImageItem } from '../src/pages/co/master/materials/image/materialImage';

const item = (imageId: number): MaterialImageItem => ({
  meta: { imageId, materialId: 1, fileName: `f${imageId}.png`, contentType: 'image/png', fileSize: 10, sortSeq: imageId },
  url: `blob:x/${imageId}`,
});

function Harness({ images, onClose = () => undefined }: { images: MaterialImageItem[]; onClose?: () => void }) {
  const [index, setIndex] = useState(0);
  return <ThemeProvider theme={createTheme()}>
    <MaterialImageZoomDialog open images={images} index={index} onIndexChange={setIndex} onClose={onClose} />
  </ThemeProvider>;
}

describe('MaterialImageZoomDialog', () => {
  it('shows the file name and position in the title', () => {
    render(<Harness images={[item(1), item(2)]} />);
    expect(screen.getByText('이미지 확대 · f1.png (1/2)')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'f1.png' })).toHaveAttribute('src', 'blob:x/1');
  });

  it('zooms with the buttons, bounded between 100% and the maximum, and resets', () => {
    render(<Harness images={[item(1)]} />);
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '이미지 축소' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '확대 초기화' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '이미지 확대' }));
    expect(screen.getByText('150%')).toBeInTheDocument();
    for (let i = 0; i < 20; i += 1) fireEvent.click(screen.getByRole('button', { name: '이미지 확대' }));
    expect(screen.getByText(`${ZOOM_MAX * 100}%`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '이미지 확대' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '확대 초기화' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('zooms with the mouse wheel', () => {
    render(<Harness images={[item(1)]} />);
    const viewport = screen.getByTestId('material-image-zoom-viewport');
    fireEvent.wheel(viewport, { deltaY: -100 });
    expect(screen.getByText('150%')).toBeInTheDocument();
    fireEvent.wheel(viewport, { deltaY: 100 });
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('moves the image while dragging only when zoomed in', () => {
    render(<Harness images={[item(1)]} />);
    const viewport = screen.getByTestId('material-image-zoom-viewport');
    const image = screen.getByRole('img', { name: 'f1.png' });
    fireEvent.pointerDown(viewport, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(viewport, { clientX: 30, clientY: 20, pointerId: 1 });
    expect(image.style.transform || getComputedStyle(image).transform).not.toContain('translate(30px');
    fireEvent.pointerUp(viewport, { pointerId: 1 });
    fireEvent.wheel(viewport, { deltaY: -100 });
    fireEvent.pointerDown(viewport, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(viewport, { clientX: 30, clientY: 20, pointerId: 1 });
    expect(getComputedStyle(image).transform).toContain('translate(30px, 20px)');
  });

  it('pages with the buttons and the arrow keys, wrapping around, and resets the zoom', () => {
    render(<Harness images={[item(1), item(2), item(3)]} />);
    fireEvent.click(screen.getByRole('button', { name: '이미지 확대' }));
    fireEvent.click(screen.getByRole('button', { name: '다음 이미지' }));
    expect(screen.getByText('이미지 확대 · f2.png (2/3)')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('이미지 확대 · f3.png (3/3)')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('이미지 확대 · f1.png (1/3)')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('이미지 확대 · f3.png (3/3)')).toBeInTheDocument();
  });

  it('has no paging for a single image', () => {
    render(<Harness images={[item(1)]} />);
    expect(screen.queryByRole('button', { name: '다음 이미지' })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('이미지 확대 · f1.png (1/1)')).toBeInTheDocument();
  });

  it('closes with Escape and with the close button', () => {
    const onClose = vi.fn();
    render(<Harness images={[item(1)]} onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: '이미지 확대 닫기' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders nothing without images', () => {
    const { container } = render(<ThemeProvider theme={createTheme()}>
      <MaterialImageZoomDialog open images={[]} index={0} onIndexChange={() => undefined} onClose={() => undefined} />
    </ThemeProvider>);
    expect(container).toBeEmptyDOMElement();
  });
});
