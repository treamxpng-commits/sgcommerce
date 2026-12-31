import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSriLankanPhone,
  isValidPassword,
  isSafeUrl,
  isValidLessonDate,
  parseVideoUrl,
  sortRecordingsByLessonDate,
  filterStudents,
  MONTHS,
} from './commerce';

test('supports all 12 calendar months', () => {
  assert.equal(MONTHS.length, 12);
  assert.equal(MONTHS[0], 'January');
  assert.equal(MONTHS[11], 'December');
});

test('normalizes Sri Lankan phone numbers to +94 format', () => {
  assert.equal(normalizeSriLankanPhone('0771234567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('071 234 5678'), '+94712345678');
  assert.equal(normalizeSriLankanPhone('77-123-4567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('+94 76 555 4433'), '+94765554433');
  assert.equal(normalizeSriLankanPhone('94701112222'), '+94701112222');
  assert.equal(normalizeSriLankanPhone('0094779998888'), '+94779998888');
  assert.equal(normalizeSriLankanPhone('12345'), null);
  assert.equal(normalizeSriLankanPhone('0012345678'), null);
  assert.equal(normalizeSriLankanPhone('abcdefghij'), null);
});

test('enforces password policy', () => {
  assert.equal(isValidPassword('Pass1234').valid, true);
  assert.equal(isValidPassword('short1').valid, false);
  assert.equal(isValidPassword('allletters').valid, false);
  assert.equal(isValidPassword('12345678').valid, false);
});

test('blocks unsafe URL schemes', () => {
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUrl('/uploads/../secret.json'), false);
  assert.equal(isSafeUrl('/uploads/teacher-photo.jpg'), true);
  assert.equal(isSafeUrl('https://wa.me/94771234567'), true);
  assert.equal(isSafeUrl('', true), true);
  assert.equal(isSafeUrl('', false), false);
});

test('validates ISO lesson dates accurately', () => {
  assert.equal(isValidLessonDate('2026-03-15'), true);
  assert.equal(isValidLessonDate('2026-02-30'), false);
  assert.equal(isValidLessonDate('15-03-2026'), false);
});

test('parses YouTube, Vimeo, and direct HTTPS video URLs', () => {
  const ytWatch = parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(ytWatch.valid, true);
  assert.equal(ytWatch.provider, 'youtube');
  assert.equal(ytWatch.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');
  assert.equal(ytWatch.isUnlistedWarning, true);

  const ytShort = parseVideoUrl('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(ytShort.valid, true);
  assert.equal(ytShort.provider, 'youtube');

  const vimeo = parseVideoUrl('https://vimeo.com/123456789');
  assert.equal(vimeo.valid, true);
  assert.equal(vimeo.provider, 'vimeo');
  assert.equal(vimeo.isUnlistedWarning, false);

  const direct = parseVideoUrl('https://cdn.example.com/lessons/grade10-jan.mp4');
  assert.equal(direct.valid, true);
  assert.equal(direct.provider, 'direct');

  const invalid = parseVideoUrl('javascript:alert(1)');
  assert.equal(invalid.valid, false);
});

test('sorts recordings by lesson date deterministically', () => {
  const sorted = sortRecordingsByLessonDate([
    { lessonDate: '2026-01-05', title: 'B' },
    { lessonDate: '2026-01-19', title: 'A' },
    { lessonDate: '2026-01-12', title: 'C' },
  ]);
  assert.deepEqual(sorted.map((r) => r.lessonDate), ['2026-01-19', '2026-01-12', '2026-01-05']);
});

test('filters students by name, normalized phone, grade, and status', () => {
  const list = [
    {
      studentId: 's1',
      fullName: 'Kasun Perera',
      phoneNumber: '0771234567',
      normalizedPhoneNumber: '+94771234567',
      grade: 'Grade 10' as const,
      academicYear: '2026',
      accountStatus: 'Active' as const,
      authUid: 'u1',
      createdAt: '',
      updatedAt: '',
    },
    {
      studentId: 's2',
      fullName: 'Nethmi Silva',
      phoneNumber: '0719876543',
      normalizedPhoneNumber: '+94719876543',
      grade: 'Grade 11' as const,
      academicYear: '2026',
      accountStatus: 'Suspended' as const,
      authUid: 'u2',
      createdAt: '',
      updatedAt: '',
    },
  ];
  assert.equal(filterStudents(list, { grade: 'Grade 10' }).length, 1);
  assert.equal(filterStudents(list, { status: 'Suspended' }).length, 1);
  assert.equal(filterStudents(list, { query: '771234567' })[0].studentId, 's1');
  assert.equal(filterStudents(list, { query: 'nethmi' })[0].studentId, 's2');
});
