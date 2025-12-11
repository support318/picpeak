import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Download, Check, ChevronDown } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useTheme } from '../../../contexts/ThemeContext';
import { AuthenticatedImage } from '../../common';
import type { BaseGalleryLayoutProps } from './BaseGalleryLayout';
import type { Photo } from '../../../types';

interface MasonryPhotoProps {
  photo: Photo;
  isSelected: boolean;
  isSelectionMode: boolean;
  onClick: (e: React.MouseEvent) => void;
  onDownload: (e: React.MouseEvent) => void;
  onToggleSelect: () => void;
  allowDownloads?: boolean;
}

const MasonryPhoto: React.FC<MasonryPhotoProps> = ({
  photo,
  isSelected,
  isSelectionMode,
  onClick,
  onDownload,
  onToggleSelect,
  allowDownloads = true,
}) => {
  // Calculate aspect ratio from photo dimensions or use default
  const aspectRatio = photo.width && photo.height
    ? photo.width / photo.height
    : 4/3;

  return (
    <div
      className="relative group cursor-pointer mb-2"
      onClick={onClick}
      style={{ breakInside: 'avoid' }}
    >
      {/* Container maintains aspect ratio */}
      <div
        className="relative w-full overflow-hidden rounded-sm bg-neutral-200"
        style={{ paddingBottom: `${(1 / aspectRatio) * 100}%` }}
      >
        <AuthenticatedImage
          src={photo.thumbnail_url || photo.url}
          alt={photo.filename}
          className="absolute inset-0 w-full h-full object-cover"
          loading="lazy"
          isGallery={true}
          protectFromDownload={!allowDownloads}
        />

        {/* Subtle overlay on hover - only shows action buttons, no zoom effect */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-200">
          {/* Download button - appears on hover */}
          {allowDownloads && !isSelectionMode && (
            <button
              className="absolute bottom-2 right-2 p-2 bg-white/90 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              onClick={onDownload}
              aria-label="Download photo"
            >
              <Download className="w-4 h-4 text-neutral-700" />
            </button>
          )}
        </div>

        {/* Selection Checkbox */}
        <button
          type="button"
          aria-label={`Select ${photo.filename}`}
          role="checkbox"
          aria-checked={isSelected}
          data-testid={`gallery-photo-checkbox-${photo.id}`}
          className={`absolute top-2 right-2 z-20 transition-opacity ${
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
          onClick={(e) => { e.stopPropagation(); onToggleSelect(); }}
        >
          <div className={`w-6 h-6 rounded-full border-2 ${isSelected ? 'bg-white border-white' : 'bg-white/80 border-white/80'} flex items-center justify-center`}>
            {isSelected && <Check className="w-4 h-4 text-neutral-800" />}
          </div>
        </button>
      </div>
    </div>
  );
};

export const MasonryGalleryLayout: React.FC<BaseGalleryLayoutProps> = ({
  photos,
  slug,
  onPhotoClick,
  onDownload,
  selectedPhotos = new Set(),
  isSelectionMode = false,
  onPhotoSelect,
  allowDownloads = true,
  eventName,
  eventDate,
  heroPhotoOverride,
}) => {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [showGallery, setShowGallery] = useState(false);
  const gallerySettings = theme.gallerySettings || {};
  const gutter = gallerySettings.masonryGutter || 8;

  // Fixed 3 columns on desktop, 2 on mobile
  const columns = isMobile ? 2 : 3;

  // Handle resize for mobile detection
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Get hero photo - use override if provided, otherwise use first photo
  const heroPhoto = useMemo(() => {
    if (heroPhotoOverride) return heroPhotoOverride;
    if (photos.length > 0) return photos[0];
    return null;
  }, [heroPhotoOverride, photos]);

  // Format event date
  const formattedDate = useMemo(() => {
    if (!eventDate) return '';
    try {
      const date = parseISO(eventDate);
      return format(date, 'MMMM d, yyyy').toUpperCase();
    } catch {
      return '';
    }
  }, [eventDate]);

  // Scroll to gallery section
  const scrollToGallery = () => {
    setShowGallery(true);
    setTimeout(() => {
      galleryRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  // Distribute photos across columns using a balanced approach
  const photoColumns = useMemo(() => {
    const cols: Photo[][] = Array.from({ length: columns }, () => []);
    const columnHeights: number[] = Array(columns).fill(0);

    photos.forEach((photo) => {
      // Find the column with the minimum height
      const minHeightIndex = columnHeights.indexOf(Math.min(...columnHeights));
      cols[minHeightIndex].push(photo);

      // Calculate height contribution based on aspect ratio
      const aspectRatio = photo.width && photo.height
        ? photo.width / photo.height
        : 4/3;
      const heightContribution = 1 / aspectRatio;
      columnHeights[minHeightIndex] += heightContribution;
    });

    return cols;
  }, [photos, columns]);

  return (
    <div ref={containerRef}>
      {/* Hero Section - Full viewport height */}
      {heroPhoto && (
        <div className="relative w-screen -ml-[50vw] left-1/2 h-screen">
          {/* Hero Background Image */}
          <div className="absolute inset-0">
            <AuthenticatedImage
              src={heroPhoto.url || heroPhoto.thumbnail_url}
              alt={eventName || 'Gallery hero'}
              className="w-full h-full object-cover"
              isGallery={true}
            />
            {/* Dark overlay for text readability */}
            <div className="absolute inset-0 bg-black/30" />
          </div>

          {/* Hero Content - Centered */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-4">
            {/* Event Title */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-wide mb-4 uppercase">
              {eventName || 'Gallery'}
            </h1>

            {/* Event Date */}
            {formattedDate && (
              <p className="text-sm sm:text-base tracking-[0.3em] mb-8 opacity-90">
                {formattedDate}
              </p>
            )}

            {/* View Gallery Button */}
            <button
              onClick={scrollToGallery}
              className="mt-4 px-8 py-3 border border-white/60 text-white text-sm tracking-widest uppercase hover:bg-white/10 transition-colors duration-300"
            >
              View Gallery
            </button>
          </div>

          {/* Scroll indicator */}
          <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce">
            <ChevronDown className="w-8 h-8 text-white/70" />
          </div>
        </div>
      )}

      {/* Gallery Section */}
      <div
        ref={galleryRef}
        className={`${heroPhoto ? 'pt-8' : ''} px-2 sm:px-4`}
      >
        {/* Masonry Grid */}
        <div
          className="flex w-full"
          style={{ gap: `${gutter}px` }}
        >
          {photoColumns.map((column, columnIndex) => (
            <div
              key={columnIndex}
              className="flex-1 flex flex-col"
              style={{ gap: `${gutter}px` }}
            >
              {column.map((photo) => {
                const originalIndex = photos.findIndex(p => p.id === photo.id);
                return (
                  <MasonryPhoto
                    key={photo.id}
                    photo={photo}
                    isSelected={selectedPhotos.has(photo.id)}
                    isSelectionMode={isSelectionMode}
                    onClick={() => onPhotoClick(originalIndex)}
                    onDownload={(e) => onDownload(photo, e)}
                    onToggleSelect={() => onPhotoSelect && onPhotoSelect(photo.id)}
                    allowDownloads={allowDownloads}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
