import "./homePage.css";

const strands = Array.from({ length: 18 }, (_, index) => index - 8.5);

export function HomePage() {
  return <main className="audio-home">
    <h1 className="audio-home-title">Audio Harness</h1>
    <p className="audio-home-caption">语音能力编排</p>
    <svg className="audio-home-art" viewBox="0 32 1200 356" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="home-wave-forward" x1="24" x2="1176" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="currentColor" stopOpacity=".12" />
          <stop offset=".3" stopColor="currentColor" stopOpacity=".7" />
          <stop offset=".66" stopColor="currentColor" stopOpacity=".94" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".14" />
        </linearGradient>
        <linearGradient id="home-wave-return" className="audio-home-return-color" x1="24" x2="1176" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="currentColor" stopOpacity=".12" />
          <stop offset=".34" stopColor="currentColor" stopOpacity=".75" />
          <stop offset=".73" stopColor="currentColor" stopOpacity=".53" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".08" />
        </linearGradient>
      </defs>
      <g className="audio-home-wave" stroke="url(#home-wave-forward)">
        {strands.map(offset => <path key={offset} d={
          `M 24 ${224 + offset * 2.6} C 244 ${227 - offset * 5}, 310 ${76 + offset * 4.5}, 481 ${113 + offset * 6}
           S 672 ${327 + offset * 6}, 843 ${283 + offset * 6}
           S 1016 ${132 + offset * 2.7}, 1176 ${183 + offset * 2.1}`
        } />)}
      </g>
      <g className="audio-home-wave audio-home-wave-return" stroke="url(#home-wave-return)">
        {strands.map(offset => <path key={offset} d={
          `M 24 ${252 + offset * 2.4} C 228 ${212 + offset * 3}, 298 ${336 + offset * 6}, 478 ${282 + offset * 5}
           S 674 ${111 + offset * 6}, 824 ${140 + offset * 4.8}
           S 1018 ${268 + offset * 4.5}, 1176 ${215 + offset * 2.1}`
        } />)}
      </g>
    </svg>
  </main>;
}
