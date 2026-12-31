import { useEffect, useState, type FormEvent } from 'react';
import { Upload, Loader2, Save, GraduationCap } from 'lucide-react';
import type { WebsiteSettings } from '../../types';
import { isSafeUrl } from '../../lib/commerce';
import { api } from '../../lib/api';
import { syncWebsiteSettingsToFirestore } from '../../lib/firestoreSync';

interface AdminSettingsProps {
  settings: WebsiteSettings;
  onSettingsUpdated: (settings: WebsiteSettings) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AdminSettings({
  settings,
  onSettingsUpdated,
  onNotify,
}: AdminSettingsProps) {
  const [form, setForm] = useState(settings);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.adminUploadImage(file);
      setForm((prev) => ({ ...prev, teacherPhotoUrl: res.url }));
      onNotify('success', 'Teacher photograph uploaded. Click Save Changes to publish it.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !isSafeUrl(form.teacherPhotoUrl, true) ||
      !isSafeUrl(form.joinClassUrl, true) ||
      !isSafeUrl(form.facebookUrl, true) ||
      !isSafeUrl(form.youtubeUrl, true)
    ) {
      onNotify('error', 'Please enter valid HTTPS URLs for links and photos.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.adminSaveSettings({
        websiteName: form.websiteName.trim(),
        headlineSinhala: form.headlineSinhala.trim(),
        teacherName: form.teacherName.trim(),
        teacherQualifications: form.teacherQualifications.trim(),
        university: form.university.trim(),
        teacherPhotoUrl: form.teacherPhotoUrl.trim(),
        joinClassUrl: form.joinClassUrl.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        contactPhone: form.contactPhone.trim(),
        facebookUrl: form.facebookUrl.trim(),
        youtubeUrl: form.youtubeUrl.trim(),
        classDescription: form.classDescription.trim(),
      });
      void syncWebsiteSettingsToFirestore(res.settings).catch(() => {});
      onSettingsUpdated(res.settings);
      onNotify('success', 'Website settings saved. The public homepage is now updated.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save website settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#151C2C]">
          Website Settings
        </h1>
        <p className="text-sm text-[#151C2C]/65 mt-1">
          Update the teacher photograph, qualifications, class introduction, and contact links displayed on the public homepage.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Teacher Photo Upload Section */}
        <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-6">
          <h2 className="text-base font-bold text-[#151C2C]">Teacher Photograph</h2>
          <p className="text-xs text-[#151C2C]/60 mt-1">
            Upload your real studio portrait (JPEG, PNG, or WebP, max 5 MB). Portrait ratio (3:4) works best.
          </p>

          <div className="mt-5 flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="w-28 h-36 rounded-2xl overflow-hidden bg-[#F2F7FF] border border-[#1765D1]/15 flex items-center justify-center shrink-0">
              {form.teacherPhotoUrl ? (
                <img
                  src={form.teacherPhotoUrl}
                  alt={form.teacherName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <GraduationCap className="w-8 h-8 text-[#1765D1]" />
              )}
            </div>

            <div className="space-y-3 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1765D1] text-white text-sm font-semibold hover:bg-[#114ea3] transition-colors cursor-pointer">
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>{uploading ? 'Uploading...' : 'Upload Teacher Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
                {form.teacherPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, teacherPhotoUrl: '' }))}
                    className="px-4 py-2 rounded-full border border-[#151C2C]/15 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
              <input
                type="url"
                aria-label="Teacher photo URL"
                value={form.teacherPhotoUrl}
                onChange={(e) => setForm((p) => ({ ...p, teacherPhotoUrl: e.target.value }))}
                placeholder="Or paste an HTTPS image URL"
                className="w-full max-w-md px-3.5 py-2 rounded-xl border border-[#151C2C]/12 text-xs outline-none focus:border-[#1765D1]"
              />
            </div>
          </div>
        </div>

        {/* Teacher & Branding Information */}
        <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#151C2C]">Hero &amp; Teacher Details</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-brand" className="block text-sm font-semibold text-[#151C2C] mb-1">
                Website Name
              </label>
              <input
                id="set-brand"
                type="text"
                value={form.websiteName}
                onChange={(e) => setForm((p) => ({ ...p, websiteName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                required
              />
            </div>
            <div>
              <label htmlFor="set-teacher" className="block text-sm font-semibold text-[#151C2C] mb-1">
                Teacher Name
              </label>
              <input
                id="set-teacher"
                type="text"
                value={form.teacherName}
                onChange={(e) => setForm((p) => ({ ...p, teacherName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-qual" className="block text-sm font-semibold text-[#151C2C] mb-1">
                Teacher Qualifications
              </label>
              <input
                id="set-qual"
                type="text"
                value={form.teacherQualifications}
                onChange={(e) =>
                  setForm((p) => ({ ...p, teacherQualifications: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
              />
            </div>
            <div>
              <label htmlFor="set-uni" className="block text-sm font-semibold text-[#151C2C] mb-1">
                University Name
              </label>
              <input
                id="set-uni"
                type="text"
                value={form.university}
                onChange={(e) => setForm((p) => ({ ...p, university: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-headline" className="block text-sm font-semibold text-[#151C2C] mb-1">
              Main Sinhala Headline
            </label>
            <input
              id="set-headline"
              type="text"
              value={form.headlineSinhala}
              onChange={(e) => setForm((p) => ({ ...p, headlineSinhala: e.target.value }))}
              style={{ fontFamily: 'var(--font-sinhala)' }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
              required
            />
          </div>

          <div>
            <label htmlFor="set-intro" className="block text-sm font-semibold text-[#151C2C] mb-1">
              Class Introduction (Sinhala)
            </label>
            <textarea
              id="set-intro"
              rows={3}
              value={form.classDescription}
              onChange={(e) => setForm((p) => ({ ...p, classDescription: e.target.value }))}
              style={{ fontFamily: 'var(--font-sinhala)' }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1] resize-none"
            />
          </div>
        </div>

        {/* Contact & Social Links */}
        <div className="bg-white rounded-2xl border border-[#151C2C]/8 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#151C2C]">Contact &amp; Social Links</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-join" className="block text-sm font-semibold text-[#151C2C] mb-1">
                Join Classes URL (Registration or WhatsApp Link)
              </label>
              <input
                id="set-join"
                type="url"
                value={form.joinClassUrl}
                onChange={(e) => setForm((p) => ({ ...p, joinClassUrl: e.target.value }))}
                placeholder="https://wa.me/94771234567"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
              />
            </div>
            <div>
              <label htmlFor="set-whatsapp" className="block text-sm font-semibold text-[#151C2C] mb-1">
                WhatsApp Number
              </label>
              <input
                id="set-whatsapp"
                type="tel"
                value={form.whatsappNumber}
                onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                placeholder="+94771234567"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm sg-tabular outline-none focus:border-[#1765D1]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="set-phone" className="block text-sm font-semibold text-[#151C2C] mb-1">
                Display Contact Phone
              </label>
              <input
                id="set-phone"
                type="tel"
                value={form.contactPhone}
                onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))}
                placeholder="+94 77 123 4567"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm sg-tabular outline-none focus:border-[#1765D1]"
              />
            </div>
            <div>
              <label htmlFor="set-yt" className="block text-sm font-semibold text-[#151C2C] mb-1">
                YouTube URL
              </label>
              <input
                id="set-yt"
                type="url"
                value={form.youtubeUrl}
                onChange={(e) => setForm((p) => ({ ...p, youtubeUrl: e.target.value }))}
                placeholder="https://youtube.com/@..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
              />
            </div>
            <div>
              <label htmlFor="set-fb" className="block text-sm font-semibold text-[#151C2C] mb-1">
                Facebook URL
              </label>
              <input
                id="set-fb"
                type="url"
                value={form.facebookUrl}
                onChange={(e) => setForm((p) => ({ ...p, facebookUrl: e.target.value }))}
                placeholder="https://facebook.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#151C2C]/15 text-sm outline-none focus:border-[#1765D1]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploading}
            className="sg-royal-button inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
