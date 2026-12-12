import { NextRequest, NextResponse } from 'next/server';
import {
  cleanCVText,
  detectCVSections,
  extractExperienceBullets,
  getWordCount,
  parseCVFile,
} from '@/features/cv/server/cv-parser';
import { analyzeCV, matchRoleKeywords } from '@/features/cv/server/ats-scorer';
import {
  generateRoastSummary,
  improveBulletsWithAI,
  type ImprovedBullet,
} from '@/features/cv/server/bullet-rewriter';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  exceedsBodyLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';
import { errorResponse } from '@/lib/http/errors';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {

  if (exceedsBodyLimit(req, BODY_LIMITS.roastCv)) {
    return payloadTooLarge('Upload is too large.');
  }

  const rateLimit = await checkRateLimit(req, RATE_LIMITS.roastCv);
  if (!rateLimit.ok) {
    return tooManyRequests(rateLimit.retryAfterSec, 'Too many CV reviews. Try again in a few minutes.');
  }

  const limited = await readBodyWithinLimit(req, BODY_LIMITS.roastCv);
  if (!limited) {
    return payloadTooLarge('Upload is too large.');
  }
  try {
    const formData = await limited.formData();
    const file = formData.get('file') as File | null;
    const targetRole = ((formData.get('targetRole') as string | null) ?? '').trim();

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Max 10MB' }, { status: 400 });
    }

    const allowedTypes = new Set([
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]);

    if (!allowedTypes.has(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload PDF or DOCX' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsedCV = await parseCVFile(buffer, file.name);
    const cleanText = cleanCVText(parsedCV.text);
    const sections = detectCVSections(cleanText);
    const bullets = extractExperienceBullets(cleanText);
    const atsScore = analyzeCV(cleanText, parsedCV.pages, targetRole || undefined);
    const roleAnalysis = targetRole
      ? matchRoleKeywords(cleanText, targetRole)
      : { matched: [], missing: [], score: 0 };
    // Independent AI calls run in parallel: worst-case latency is one call,
    // not two. Each falls back to rule-based output on failure.
    const [roastSummary, improvedBullets] = await Promise.all([
      generateRoastSummary(cleanText, atsScore, targetRole || undefined),
      bullets.length > 0
        ? improveBulletsWithAI(bullets.slice(0, 10), targetRole || 'general').catch((error): ImprovedBullet[] => {
            console.error('AI improvement failed:', error);
            return [];
          })
        : Promise.resolve<ImprovedBullet[]>([]),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        text: cleanText,
        wordCount: getWordCount(cleanText),
        pages: parsedCV.pages,
        sections,
        atsScore,
        roleAnalysis,
        roastSummary,
        improvedBullets,
      },
    });
  } catch (error) {
    return errorResponse(error, { context: 'roast-cv/analyze', fallback: 'Could not analyse your CV right now. Please try again.' });
  }
}

export async function OPTIONS() {
  return NextResponse.json({}, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
