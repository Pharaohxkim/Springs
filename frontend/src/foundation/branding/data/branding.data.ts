import { supabase } from '@/lib/supabase';
import type { Branding } from '../types';

const BUCKET = 'suzzie-springs-documents';
const SIGNED_TTL = 60 * 60; // 1 hour

interface BrandingRow {
  school_name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  motto: string | null;
  crest_path: string | null;
  watermark_path: string | null;
  signature_primary_path: string | null;
  signature_secondary_path: string | null;
}

async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
  if (error) return null;
  return data.signedUrl;
}

export async function fetchBranding(): Promise<Branding> {
  const { data, error } = await supabase
    .from('foundation_branding')
    .select(
      'school_name, address, phone, email, motto, crest_path, watermark_path, signature_primary_path, signature_secondary_path',
    )
    .single();

  if (error) throw error;
  const row = data as BrandingRow;

  const [crestUrl, watermarkUrl, signaturePrimaryUrl, signatureSecondaryUrl] = await Promise.all([
    signedUrl(row.crest_path),
    signedUrl(row.watermark_path),
    signedUrl(row.signature_primary_path),
    signedUrl(row.signature_secondary_path),
  ]);

  return {
    schoolName: row.school_name,
    address: row.address,
    phone: row.phone,
    email: row.email,
    motto: row.motto,
    crestUrl,
    watermarkUrl,
    signaturePrimaryUrl,
    signatureSecondaryUrl,
  };
}

export const FALLBACK_BRANDING: Branding = {
  schoolName: 'Suzzie Springs Academy',
  address: null,
  phone: null,
  email: null,
  motto: null,
  crestUrl: null,
  watermarkUrl: null,
  signaturePrimaryUrl: null,
  signatureSecondaryUrl: null,
};