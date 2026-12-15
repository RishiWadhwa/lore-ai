export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M5.4 14.2c2.2-2 6-2.6 9.2-.8.2.1.4.4.4.7v8.2c0 .4-.4.7-.8.6-2.4-.9-5.6-.4-7.8.7-.4.2-1 0-1-.5v-8.2c0-.3.2-.6.6-.7z" />
      <path fill="currentColor" d="M26.6 14.2c-2.2-2-6-2.6-9.2-.8-.2.1-.4.4-.4.7v8.2c0 .4.4.7.8.6 2.4-.9 5.6-.4 7.8.7.4.2 1 0 1-.5v-8.2c0-.3-.2-.6-.6-.7z" />
      <path fill="#fff" opacity="0.32" d="M6.6 15c1.8-1.3 4.6-1.6 7.2-.6v1.7c-2-.7-4.8-.4-6.6.7V15.4c-.2-.1-.4-.3-.6-.4zM25.4 15c-1.8-1.3-4.6-1.6-7.2-.6v1.7c2-.7 4.8-.4 6.6.7V15.4c.2-.1.4-.3.6-.4z" />
      <path fill="currentColor" d="M16 5.2 17.1 7.4 19.4 8.5 17.1 9.6 16 11.8 14.9 9.6 12.6 8.5 14.9 7.4Z" />
      <ellipse cx="16" cy="16.5" rx="14" ry="6.4" fill="none" stroke="currentColor" strokeWidth="1.6" transform="rotate(-32 16 16.5)" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="wordmark">
      Lore<span>AI</span>
    </span>
  )
}
