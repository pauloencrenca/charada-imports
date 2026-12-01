import { INSTAGRAM_URL } from '../lib/catalog';

export default function InstagramLink({ withText = false, className = '' }) {
  return (
    <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={`instagram ${className}`} aria-label={withText ? undefined : 'Instagram da Charada Imports'}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
      {withText && <span>@charadaimportss_</span>}
    </a>
  );
}
