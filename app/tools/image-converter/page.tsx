import { Repeat } from 'lucide-react';
import { ImageToolPage } from '@/features/image-tools/ui/ImageToolPage';
import { ImageConverter } from '@/features/image-tools/ui/ImageConverter';

export default function ImageConverterPage() {
  return (
    <ImageToolPage
      icon={Repeat}
      title="Image Converter"
      subtitle="Convert any image to JPG, PNG, WebP, AVIF, GIF, TIFF or HEIF."
      chips={['PNG ↔ JPG', 'HEIC to JPG', 'WebP to JPG', 'Any image to WebP', 'AVIF, GIF, TIFF, SVG']}
    >
      <ImageConverter />
    </ImageToolPage>
  );
}
