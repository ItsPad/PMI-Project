import React, { useState, useEffect, useRef } from 'react';
import { api, resolveMediaUrl } from '../services/api';
import { compressImageFile } from '../utils/imageCompressor';
import Modal, { ModalHeader } from './ui/Modal';
import { useToast } from './ui/UIProvider';

export default function PhotoAlbumModal({ isOpen, onClose, currentProfile }) {
  const toast = useToast();
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [caption, setCaption] = useState('');
  const fileRef = useRef(null);

  const loadAlbum = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAlbum();
      setPhotos(data.photos || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) loadAlbum();
  }, [isOpen]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const { dataUrl } = await compressImageFile(file);
      await api.uploadAlbumPhoto({
        uploaderId: currentProfile.id,
        dataUrl,
        caption: caption.trim(),
      });
      setCaption('');
      loadAlbum();
    } catch (err) {
      toast(err.message || 'อัปโหลดรูปไม่สำเร็จ', { type: 'error' });
    } finally {
      setIsUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        size="xl"
        scrollable={false}
        labelledBy="album-modal-title"
        panelClassName=""
      >
        <ModalHeader
          id="album-modal-title"
          icon="📸"
          title="อัลบั้มความทรงจำบ้านเรา"
          subtitle={`รวมทุกรูปจากแชทกลุ่มครอบครัว (${photos.length} รูป)`}
          onClose={onClose}
          className="p-4 sm:p-5 border-b border-emerald-50"
        />

        {/* แถบเพิ่มรูปลงอัลบั้ม */}
        <div className="p-3.5 bg-emerald-50/50 border-b border-emerald-50 flex gap-2 items-center">
          <input
            type="text"
            maxLength={120}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="เขียนแคปชันความทรงจำ (ไม่บังคับ)..."
            className="flex-1 px-3.5 py-2 bg-white border border-emerald-100 rounded-xl text-sm focus:outline-none focus:border-emerald-400"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-200 text-white rounded-xl text-sm font-bold shrink-0"
          >
            {isUploading ? 'กำลังลงรูป...' : '➕ เพิ่มรูป'}
          </button>
        </div>

        {/* กริดรูปภาพ */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="py-12 text-center text-emerald-500 animate-pulse">กำลังเปิดอัลบั้ม...</div>
          ) : photos.length === 0 ? (
            <div className="py-14 text-center text-gray-500">
              <div className="text-5xl mb-2 opacity-60">🖼️</div>
              <p>ยังไม่มีรูปในอัลบั้ม ส่งรูปในแชทกลุ่มหรือกดเพิ่มรูปด้านบนได้เลย!</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((photo) => (
                <button
                  type="button"
                  key={photo.id}
                  onClick={() => setLightboxPhoto(photo)}
                  className="group relative aspect-square rounded-2xl overflow-hidden bg-gray-100 border-2 border-white shadow-sm hover:shadow-md transition-all"
                >
                  <img
                    src={resolveMediaUrl(photo.imageUrl)}
                    alt={photo.caption || 'รูปครอบครัว'}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-left text-white">
                    <div className="text-xs font-bold truncate">
                      {photo.uploader?.displayName || photo.uploaderId}
                    </div>
                    {photo.caption && (
                      <div className="text-xs text-white/85 truncate">{photo.caption}</div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Lightbox ดูรูปเต็มจอ */}
      <Modal
        isOpen={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        variant="media"
        ariaLabel="ดูรูปขนาดเต็ม"
      >
        {lightboxPhoto && (
        <>
          <img
            src={resolveMediaUrl(lightboxPhoto.imageUrl)}
            alt={lightboxPhoto.caption || 'รูปครอบครัว'}
            className="max-w-full max-h-[78vh] rounded-2xl shadow-2xl object-contain"
          />
          <div className="mt-3 text-center text-white">
            <div className="font-bold">
              {lightboxPhoto.uploader?.displayName} • {lightboxPhoto.createdAtFormatted}
            </div>
            {lightboxPhoto.caption && <div className="text-sm text-white/80 mt-0.5">{lightboxPhoto.caption}</div>}
          </div>
        </>
        )}
      </Modal>
    </>
  );
}
