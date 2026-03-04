import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface MarketingAsset {
  id: string;
  user_id: string;
  asset_key: string;
  image_url: string;
  storage_path: string;
  alt_text: string;
  is_active: boolean;
  file_size: number;
  width: number;
  height: number;
  mime_type: string;
  created_at: string;
  updated_at: string;
}

interface UseMarketingAssetsReturn {
  assets: MarketingAsset[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  getAssetByKey: (key: string) => MarketingAsset | undefined;
}

export function useMarketingAssets(assetKey?: string): UseMarketingAssetsReturn {
  const [assets, setAssets] = useState<MarketingAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAssets = async () => {
    try {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('marketing_assets')
        .select('*')
        .eq('is_active', true)
        .order('updated_at', { ascending: false });

      if (assetKey) {
        query = query.eq('asset_key', assetKey);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;

      setAssets(data || []);
    } catch (err) {
      console.error('Error fetching marketing assets:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch assets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [assetKey]);

  const getAssetByKey = (key: string): MarketingAsset | undefined => {
    return assets.find(asset => asset.asset_key === key);
  };

  return {
    assets,
    loading,
    error,
    refetch: fetchAssets,
    getAssetByKey,
  };
}

export async function uploadMarketingAsset(
  file: File,
  assetKey: string,
  altText: string = ''
): Promise<{ success: boolean; error?: string; asset?: MarketingAsset }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: 'User not authenticated' };
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${assetKey}-${Date.now()}.${fileExt}`;
    const filePath = `${user.id}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('marketing-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('marketing-images')
      .getPublicUrl(filePath);

    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });

    const { data: existingAsset } = await supabase
      .from('marketing_assets')
      .select('*')
      .eq('user_id', user.id)
      .eq('asset_key', assetKey)
      .maybeSingle();

    if (existingAsset) {
      await supabase.storage
        .from('marketing-images')
        .remove([existingAsset.storage_path]);

      const { data, error: updateError } = await supabase
        .from('marketing_assets')
        .update({
          image_url: publicUrl,
          storage_path: filePath,
          alt_text: altText,
          file_size: file.size,
          width: img.width,
          height: img.height,
          mime_type: file.type,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingAsset.id)
        .select()
        .single();

      if (updateError) throw updateError;

      return { success: true, asset: data };
    } else {
      const { data, error: insertError } = await supabase
        .from('marketing_assets')
        .insert({
          user_id: user.id,
          asset_key: assetKey,
          image_url: publicUrl,
          storage_path: filePath,
          alt_text: altText,
          is_active: true,
          file_size: file.size,
          width: img.width,
          height: img.height,
          mime_type: file.type
        })
        .select()
        .single();

      if (insertError) throw insertError;

      return { success: true, asset: data };
    }
  } catch (err) {
    console.error('Error uploading marketing asset:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to upload asset'
    };
  }
}

export async function deleteMarketingAsset(assetId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { data: asset, error: fetchError } = await supabase
      .from('marketing_assets')
      .select('storage_path')
      .eq('id', assetId)
      .single();

    if (fetchError) throw fetchError;

    await supabase.storage
      .from('marketing-images')
      .remove([asset.storage_path]);

    const { error: deleteError } = await supabase
      .from('marketing_assets')
      .delete()
      .eq('id', assetId);

    if (deleteError) throw deleteError;

    return { success: true };
  } catch (err) {
    console.error('Error deleting marketing asset:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete asset'
    };
  }
}

export function compressImage(file: File, maxWidth: number = 1920, quality: number = 0.85): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to compress image'));
              return;
            }

            const compressedFile = new File(
              [blob],
              file.name.replace(/\.[^/.]+$/, '.jpg'),
              {
                type: 'image/jpeg',
                lastModified: Date.now(),
              }
            );

            resolve(compressedFile);
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
}
