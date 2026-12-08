// El cuentavueltas de la pantalla «Al ralentí» (/mantenimiento). Como en una moto al dar el contacto: la aguja barre
// hasta la zona roja y vuelve, y luego se queda temblando al ralentí (`.aguja-barrido` y `.aguja-ralenti` en
// globals.css; sin movimiento si el móvil lo pide). Dibujado a mano: centro (200, 210), 0 a 12 mil vueltas en 240°.
export function Tacometro() {
  return (
    <svg viewBox="0 0 400 300" className="w-full" role="img" aria-label="Cuentavueltas al ralentí">
      <path d="M 52.8 295.0 A 170 170 0 1 1 347.2 295.0" fill="none" stroke="currentColor" strokeWidth={14} className="text-tono/10" />
      <path d="M 367.4 180.5 A 170 170 0 0 1 347.2 295.0" fill="none" stroke="currentColor" strokeWidth={14} className="text-destructive" />
      <line x1="52.8" y1="295.0" x2="70.1" y2="285.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="40.3" y1="268.1" x2="49.6" y2="264.7" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="32.6" y1="239.5" x2="52.3" y2="236.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="30.0" y1="210.0" x2="40.0" y2="210.0" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="32.6" y1="180.5" x2="52.3" y2="184.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="40.3" y1="151.9" x2="49.6" y2="155.3" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="52.8" y1="125.0" x2="70.1" y2="135.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="69.8" y1="100.7" x2="77.4" y2="107.2" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="90.7" y1="79.8" x2="103.6" y2="95.1" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="115.0" y1="62.8" x2="120.0" y2="71.4" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="141.9" y1="50.3" x2="148.7" y2="69.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="170.5" y1="42.6" x2="172.2" y2="52.4" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="200.0" y1="40.0" x2="200.0" y2="60.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="229.5" y1="42.6" x2="227.8" y2="52.4" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="258.1" y1="50.3" x2="251.3" y2="69.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="285.0" y1="62.8" x2="280.0" y2="71.4" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="309.3" y1="79.8" x2="296.4" y2="95.1" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="330.2" y1="100.7" x2="322.6" y2="107.2" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="347.2" y1="125.0" x2="329.9" y2="135.0" className="text-foreground" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="359.7" y1="151.9" x2="350.4" y2="155.3" className="text-foreground" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="367.4" y1="180.5" x2="347.7" y2="184.0" className="text-destructive" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="370.0" y1="210.0" x2="360.0" y2="210.0" className="text-destructive" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="367.4" y1="239.5" x2="347.7" y2="236.0" className="text-destructive" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <line x1="359.7" y1="268.1" x2="350.4" y2="264.7" className="text-destructive" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <line x1="347.2" y1="295.0" x2="329.9" y2="285.0" className="text-destructive" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      <text x="90.9" y="273.0" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">0</text>
      <text x="75.9" y="231.9" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">1</text>
      <text x="75.9" y="188.1" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">2</text>
      <text x="90.9" y="147.0" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">3</text>
      <text x="119.0" y="113.5" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">4</text>
      <text x="156.9" y="91.6" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">5</text>
      <text x="200.0" y="84.0" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">6</text>
      <text x="243.1" y="91.6" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">7</text>
      <text x="281.0" y="113.5" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">8</text>
      <text x="309.1" y="147.0" dy="0.35em" textAnchor="middle" className="fill-foreground font-titular text-[22px] font-black italic">9</text>
      <text x="324.1" y="188.1" dy="0.35em" textAnchor="middle" className="fill-destructive font-titular text-[22px] font-black italic">10</text>
      <text x="324.1" y="231.9" dy="0.35em" textAnchor="middle" className="fill-destructive font-titular text-[22px] font-black italic">11</text>
      <text x="309.1" y="273.0" dy="0.35em" textAnchor="middle" className="fill-destructive font-titular text-[22px] font-black italic">12</text>
      <text x="200" y="150" textAnchor="middle" className="fill-muted-foreground text-[13px] font-bold tracking-[0.2em]">
        x1000 RPM
      </text>
      <g className="aguja-barrido">
        <g className="aguja-ralenti">
          <path d="M 194 214 L 199 50 L 201 50 L 206 214 Z" className="fill-primary" />
        </g>
      </g>
      <circle cx="200" cy="210" r="16" className="fill-foreground" />
      <circle cx="200" cy="210" r="7" className="fill-background" />
    </svg>
  );
}
