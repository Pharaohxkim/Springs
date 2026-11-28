import { useRef, useState } from 'react';
import { CameraIcon } from '@phosphor-icons/react';
import { Avatar, useToast } from '@/foundation/design';
import { supabase } from '@/lib/supabase';

export interface PhotoUploadProps {
  studentId?: string;
  currentUrl: string | null;
  name: string;
  seed: string;
  onChange: (path: string | null) => void;
  disabled?: boolean;
}

export function PhotoUpload({
  studentId,
  currentUrl,
  name,
  seed,
  onChange,
  disabled,
}: PhotoUploadProps) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentUrl);

  const handleFile = async (file: File) => {
    if (!studentId) {
      toast.error('Save first', 'Save the student record, then upload a photo.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Not an image', 'Please select a JPEG, PNG, or WebP file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error('File too large', 'Maximum 4 MB.');
      return;
    }

    setUploading(true);
    try {
      const path = `${seed}/${studentId}.jpg`;
      const { error } = await supabase.storage
        .from('suzzie-springs-photos')
        .upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;

      const { data } = await supabase.storage
        .from('suzzie-springs-photos')
        .createSignedUrl(path, 3600);

      onChange(path);
      setPreviewUrl(data?.signedUrl ?? null);
      toast.success('Photo updated');
    } catch (err) {
      toast.error('Upload failed', (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => !disabled && fileRef.current?.click()}
        disabled={disabled === true || uploading}
        className="relative group rounded-full press transition-transform duration-fast disabled:cursor-not-allowed"
        aria-label={disabled ? 'Photo available after student creation' : 'Change photo'}
        aria-describedby="student-photo-hint"
      >
        <Avatar name={name} seed={seed} src={previewUrl} size={64} />
        {!disabled ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity duration-fast">
            <CameraIcon size={22} className="text-ink-inverse" weight="bold" />
          </span>
        ) : null}
        {uploading ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink/60">
            <span className="h-6 w-6 rounded-full border-2 border-ink-inverse border-t-transparent animate-spin" />
          </span>
        ) : null}
      </button>
      <p id="student-photo-hint" className="text-caption text-ink-muted text-center max-w-[8rem]">
        {disabled ? 'Add a photo from the student profile after creating this record.' : 'Click to change'}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}