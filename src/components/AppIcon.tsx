import React, { useState } from 'react';
import { AppWindow, Globe } from 'lucide-react';
import { HubItem } from '../types';

interface AppIconProps {
  item: Pick<HubItem, 'id' | 'name' | 'kind' | 'target' | 'iconUrl' | 'color'>;
  size?: number;
}

function getDomain(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export const AppIcon: React.FC<AppIconProps> = ({ item, size = 22 }) => {
  const [imgFailed, setImgFailed] = useState(false);

  // 1. Real local cached icon (downloaded in apps/<id>/ or extracted from Windows .exe)
  if (item.iconUrl && !imgFailed) {
    return (
      <img
        src={item.iconUrl}
        alt={item.name}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className="object-contain rounded-md select-none pointer-events-none"
        style={{ width: size, height: size }}
      />
    );
  }

  const domain = item.kind === 'web' ? getDomain(item.target) : null;
  const key = `${item.id} ${item.name} ${domain || ''}`.toLowerCase();

  // 2. Crisp built-in authentic brand SVGs (works offline, instant load)
  if (key.includes('antigravity')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <defs>
          <linearGradient id="agy-grad" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="0.5" stopColor="#818CF8" />
            <stop offset="1" stopColor="#C084FC" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.5L20.5 19.5C20.9 20.3 20.1 21.1 19.3 20.7L12 17L4.7 20.7C3.9 21.1 3.1 20.3 3.5 19.5L12 2.5Z"
          fill="url(#agy-grad)"
        />
        <circle cx="12" cy="11.5" r="2.2" fill="#09090B" />
      </svg>
    );
  }

  if (key.includes('chrome') || key.includes('google')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#4285F4" />
        <path d="M12 2C16.1 2 19.6 4.5 21.2 8H12C9.8 8 8 9.8 8 12C8 12.7 8.2 13.4 8.5 14L4.2 6.6C6 3.8 8.8 2 12 2Z" fill="#EA4335" />
        <path d="M12 22C7.4 22 3.5 18.9 2.3 14.6L6.6 7.2C7.5 6.4 8.7 6 10 6L8.5 14C9.2 15.2 10.5 16 12 16C13.1 16 14.1 15.5 14.8 14.8L10.6 21.9C11.1 22 11.5 22 12 22Z" fill="#34A853" />
        <path d="M21.2 8C21.7 9.2 22 10.6 22 12C22 17.5 17.5 22 12 22C11.5 22 11.1 22 10.6 21.9L14.8 14.8C15.5 14 16 13.1 16 12C16 9.8 14.2 8 12 8H21.2Z" fill="#FBBC05" />
        <circle cx="12" cy="12" r="4.2" fill="#FFFFFF" />
        <circle cx="12" cy="12" r="3.1" fill="#4285F4" />
      </svg>
    );
  }

  if (key.includes('youtube')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#FF0000" />
        <path d="M10 9L15.5 12L10 15V9Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (domain === 'x.com' || domain?.includes('twitter.com') || item.id === 'x') {
    return (
      <svg width={size - 2} height={size - 2} viewBox="0 0 24 24" fill="#FFFFFF">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }

  if (key.includes('bilibili')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M8 4L10.5 6.5M16 4L13.5 6.5" stroke="#00AEEC" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="3" y="6.5" width="18" height="13" rx="3.5" fill="#00AEEC" />
        <rect x="7.5" y="11" width="2.2" height="3.2" rx="1" fill="#FFFFFF" />
        <rect x="14.3" y="11" width="2.2" height="3.2" rx="1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('github')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="#FFFFFF">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    );
  }

  if (key.includes('deepseek')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#4D6BFE" />
        <path
          d="M7.5 13.5C7.5 10.4 9.8 8 13 8C15.4 8 17.2 9.4 17.5 11.4C16.2 11.1 15 11.6 14.3 12.5C13.5 13.5 12.2 14.2 10.6 14.2C9.5 14.2 8.4 13.9 7.5 13.5Z"
          fill="#FFFFFF"
        />
        <circle cx="13.8" cy="10.4" r="1" fill="#4D6BFE" />
        <path d="M6.5 15.8C8.6 17.2 12.6 17.6 16.2 15.8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('chatgpt') || key.includes('openai')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#10A37F" />
        <path
          d="M12 6.8L16.5 9.4V14.6L12 17.2L7.5 14.6V9.4L12 6.8Z"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('gemini')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <defs>
          <linearGradient id="gem-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4285F4" />
            <stop offset="0.5" stopColor="#9B72CB" />
            <stop offset="1" stopColor="#D96570" />
          </linearGradient>
        </defs>
        <path
          d="M12 2C12 7.5 16.5 12 22 12C16.5 12 12 16.5 12 22C12 16.5 7.5 12 2 12C7.5 12 12 7.5 12 2Z"
          fill="url(#gem-grad)"
        />
      </svg>
    );
  }

  if (key.includes('claude')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#D97757" />
        <path
          d="M12 6.5V17.5M6.5 12H17.5M8.1 8.1L15.9 15.9M15.9 8.1L8.1 15.9"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (key.includes('telegram')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#26A5E4" />
        <path d="M16.8 7.8L14.9 16.5C14.8 17.1 14.3 17.2 13.8 16.9L10.9 14.8L9.5 16.1C9.3 16.3 9.2 16.4 8.9 16.4L9.1 13.5L14.5 8.6C14.7 8.4 14.4 8.3 14.1 8.5L7.5 12.7L4.7 11.8C4.1 11.6 4.1 11.2 4.8 10.9L15.9 6.6C16.4 6.4 16.9 6.8 16.8 7.8Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('discord')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#5865F2" />
        <circle cx="9.2" cy="12.5" r="1.4" fill="#FFFFFF" />
        <circle cx="14.8" cy="12.5" r="1.4" fill="#FFFFFF" />
        <path d="M7.5 9.2C9.2 8.2 14.8 8.2 16.5 9.2M7.5 15.6C9.5 16.6 14.5 16.6 16.5 15.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('spotify')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#1DB954" />
        <path d="M7.2 9.8C10.4 8.9 14.2 9.1 17 10.6M7.9 12.7C10.5 12 13.6 12.2 16 13.4M8.6 15.5C10.6 15 13 15.1 14.9 16.1" stroke="#09090B" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  // 3. Auto-fetch real website favicon for any custom URL
  if (item.kind === 'web' && domain && !imgFailed) {
    return (
      <img
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
        alt={item.name}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className="object-contain rounded-md select-none pointer-events-none"
        style={{ width: size, height: size }}
      />
    );
  }

  // 4. Clean icon fallback
  if (item.kind === 'app') {
    return <AppWindow style={{ width: size - 2, height: size - 2, color: item.color || '#e4e4e7' }} />;
  }
  return <Globe style={{ width: size - 2, height: size - 2, color: item.color || '#e4e4e7' }} />;
};
