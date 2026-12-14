const paths = {
  lab: 'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 14h10',
  matrix: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  repair: 'M6 3a3 3 0 1 0 .01 0M6 9v6m0 0a3 3 0 1 0 .01 0M18 3a3 3 0 1 0 .01 0M18 9c0 6-12 1-12 6',
  evidence: 'M4 8v13h16V8M3 3h18v5H3zM9 12h6',
  sandbox: 'M9 5H6v14h3m6-14h3v14h-3M11 15l2-6',
  storage: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  tab: 'M3 5h18v14H3zM3 9h18M7 5v4',
  save: 'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  replay: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  copy: 'M9 9h12v12H9zM15 6V3H3v12h3',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  check: 'M4 12l5 5L20 6',
  warning: 'M12 4 2 21h20zM12 10v4m0 3v.1',
  play: 'M6 4v16l14-8z',
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
