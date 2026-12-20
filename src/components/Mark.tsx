/** Nexward mark: a map pin whose head is a camera lens, an infrared dot at its centre. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2.5c-6.1 0-11 4.8-11 10.8 0 7.6 9.4 15.4 10.3 16.1.4.3 1 .3 1.4 0 .9-.7 10.3-8.5 10.3-16.1C27 7.3 22.1 2.5 16 2.5Z" fill="#0f141c" stroke="#e8ecf1" strokeWidth="1.6" />
      <circle cx="16" cy="13.2" r="6.2" fill="none" stroke="#e8ecf1" strokeWidth="1.4" />
      <circle cx="16" cy="13.2" r="3.6" fill="none" stroke="#a7b0bc" strokeWidth="1" />
      <circle cx="16" cy="13.2" r="1.9" fill="#ff3346" />
    </svg>
  );
}
