import { ToolPage } from '@/components/tool/ToolPage';
import { CoverLetterGenerator } from '@/features/cv/cover-letter/ui/CoverLetterGenerator';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('cover-letter-generator');

export default function CoverLetterGeneratorPage() {
  return (
    <ToolPage id="cover-letter-generator" width="md" subtitle="Share your details and the hiring post, then get a letter tailored to that role.">
      <CoverLetterGenerator />
    </ToolPage>
  );
}
