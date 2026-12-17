// Imagotipo OCDC con brillo neón. Pensado para fondos oscuros (nunca sobre blanco).
// Se aclara el ícono y el halo es corto e intenso para que no se vea velado.
export default function Imagotipo({ className = '' }) {
  return (
    <img
      src="/imagotipo-recortado.png"
      alt="OCDC"
      className={`shrink-0 object-contain ${className}`}
      style={{
        filter:
          'brightness(1.35) saturate(1.4) drop-shadow(0 0 1.5px #a5f3fc) drop-shadow(0 0 5px #22d3ee) drop-shadow(0 0 12px rgba(34, 211, 238, 0.8))',
      }}
    />
  )
}
