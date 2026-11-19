'use client';
import { useState } from 'react';

export interface ProductoItem {
  id: string;
  nombre: string;
  categoria: string;
  precio_minorista: number;
  precio_mayorista?: number | null;
  cantidad_minima_mayorista?: number | null;
  stock?: number | null;
  imagen: string;
  cantidad: number;
}

interface CarritoProps {
  carrito: ProductoItem[];
  actualizarCantidad: (id: string, cant: number) => void;
  vaciarCarrito: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export default function Carrito({
  carrito,
  actualizarCantidad,
  vaciarCarrito,
  isOpenMobile,
  onCloseMobile,
}: CarritoProps) {
  const NUMERO_WHATSAPP = '5491164219993';

  const [nombreCliente, setNombreCliente] = useState('');
  const [localidad, setLocalidad] = useState('');
  const [notas, setNotas] = useState('');

  // Lógica de cálculo y detección de mayorista
  let total = 0;
  let ahorroTotal = 0;

  const carritoProcesado = carrito.map((item) => {
    let precioAplicado = item.precio_minorista;
    let esMayorista = false;

    if (
      item.precio_mayorista &&
      item.cantidad_minima_mayorista &&
      item.cantidad >= item.cantidad_minima_mayorista
    ) {
      precioAplicado = item.precio_mayorista;
      esMayorista = true;
      ahorroTotal += (item.precio_minorista - item.precio_mayorista) * item.cantidad;
    }

    const subtotal = precioAplicado * item.cantidad;
    total += subtotal;

    // Faltantes para mayorista
    const faltaParaMayorista =
      item.precio_mayorista &&
      item.cantidad_minima_mayorista &&
      item.cantidad < item.cantidad_minima_mayorista
        ? item.cantidad_minima_mayorista - item.cantidad
        : 0;

    return {
      ...item,
      precioAplicado,
      subtotal,
      esMayorista,
      faltaParaMayorista,
    };
  });

  const totalUnidades = carrito.reduce((acc, item) => acc + item.cantidad, 0);

  const enviarPedido = () => {
    if (carrito.length === 0) return;

    let mensaje = `🌸 *PEDIDO - SAHUMERIOS NOEMA* 🌸\n`;
    if (nombreCliente.trim()) {
      mensaje += `👤 *Cliente:* ${nombreCliente.trim()}\n`;
    }
    if (localidad.trim()) {
      mensaje += `📍 *Localidad / Envíos:* ${localidad.trim()}\n`;
    }
    mensaje += `📅 *Fecha:* ${new Date().toLocaleDateString('es-AR')}\n`;
    mensaje += `--------------------------------\n\n`;

    mensaje += `📦 *Detalle del pedido (${totalUnidades} unidades):*\n`;

    carritoProcesado.forEach((item) => {
      mensaje += `• *${item.cantidad}x* ${item.nombre}\n`;
      if (item.esMayorista) {
        mensaje += `   └ Precio Mayorista: $${item.precioAplicado.toLocaleString('es-AR')} c/u -> *$${item.subtotal.toLocaleString('es-AR')}* 🔥\n`;
      } else {
        mensaje += `   └ Precio: $${item.precioAplicado.toLocaleString('es-AR')} c/u -> *$${item.subtotal.toLocaleString('es-AR')}*\n`;
      }
    });

    mensaje += `\n--------------------------------\n`;
    mensaje += `💰 *TOTAL A PAGAR: $${total.toLocaleString('es-AR')}*\n`;
    if (ahorroTotal > 0) {
      mensaje += `🎉 *Ahorro aplicado por compra mayorista: $${ahorroTotal.toLocaleString('es-AR')}*\n`;
    }

    if (notas.trim()) {
      mensaje += `\n💬 *Notas adicionales:* ${notas.trim()}\n`;
    }

    mensaje += `\n¿Tienen disponibilidad para coordinar el retiro / envío y forma de pago? ¡Muchas gracias!`;

    // Registrar la venta en la API para métricas y recaudación
    fetch('/api/ventas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cliente: nombreCliente || 'Cliente WhatsApp',
        localidad: localidad || 'A coordinar',
        items: carritoProcesado,
        total,
        totalUnidades,
        origen: 'whatsapp',
        estado: 'completada',
        descontarStock: true,
      }),
    }).catch((err) => console.log('Error registrando venta:', err));

    const url = `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  };

  const contenidoCarrito = (
    <div className="flex flex-col h-full">
      {/* Encabezado */}
      <div className="flex items-center justify-between pb-3 border-b border-stone-200">
        <div className="flex items-center gap-2">
          <span className="text-xl">🧺</span>
          <h2 className="text-lg font-bold text-stone-900 tracking-tight">Tu Pedido</h2>
          {totalUnidades > 0 && (
            <span className="bg-amber-100 text-amber-900 font-semibold text-xs px-2 py-0.5 rounded-full border border-amber-200">
              {totalUnidades} {totalUnidades === 1 ? 'unidad' : 'unidades'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {carrito.length > 0 && (
            <button
              onClick={vaciarCarrito}
              title="Vaciar todo el pedido"
              className="text-xs text-stone-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              Vaciar
            </button>
          )}

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="p-1 rounded-full text-stone-500 hover:text-stone-900 hover:bg-stone-200 transition-colors md:hidden"
              aria-label="Cerrar pedido"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Lista de productos */}
      <div className="flex-1 overflow-y-auto py-3 divide-y divide-stone-100 pr-1">
        {carrito.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-16 h-16 mx-auto mb-3 text-4xl flex items-center justify-center bg-stone-100 rounded-full text-stone-400">
              🛒
            </div>
            <p className="text-stone-800 font-semibold mb-1">Tu canasto está vacío</p>
            <p className="text-stone-500 text-xs">
              Elegí del catálogo las artesanías o sahumerios que te gusten para armar tu pedido.
            </p>
          </div>
        ) : (
          carritoProcesado.map((item) => (
            <div key={item.id} className="py-3 flex gap-3 items-center">
              {/* Miniatura foto */}
              <div className="w-14 h-14 rounded-lg bg-stone-100 border border-stone-200 overflow-hidden flex-shrink-0">
                <img
                  src={item.imagen}
                  alt={item.nombre}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src =
                      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" fill="%23d6d3d1"><rect width="100%" height="100%" fill="%23f5f5f4"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="20">✨</text></svg>';
                  }}
                />
              </div>

              {/* Info producto */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-stone-900 leading-snug truncate">
                  {item.nombre}
                </p>

                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs font-bold text-stone-800">
                    ${item.precioAplicado.toLocaleString('es-AR')}
                  </span>
                  {item.esMayorista && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded border border-emerald-300">
                      Mayorista 🔥
                    </span>
                  )}
                </div>

                {item.faltaParaMayorista > 0 && item.precio_mayorista && (
                  <p className="text-[10px] text-amber-700 mt-0.5">
                    💡 Sumá {item.faltaParaMayorista} más para pagar $
                    {item.precio_mayorista.toLocaleString('es-AR')} c/u
                  </p>
                )}

                <p className="text-xs font-semibold text-stone-600 mt-1">
                  Subtotal: ${item.subtotal.toLocaleString('es-AR')}
                </p>
              </div>

              {/* Controles de cantidad */}
              <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-lg border border-stone-200">
                <button
                  onClick={() => actualizarCantidad(item.id, item.cantidad - 1)}
                  className="w-7 h-7 flex items-center justify-center rounded-md bg-white hover:bg-stone-200 text-stone-700 font-bold text-sm shadow-xs transition-colors cursor-pointer"
                  aria-label="Restar uno"
                >
                  -
                </button>
                <span className="w-6 text-center text-xs font-bold text-stone-900">
                  {item.cantidad}
                </span>
                <button
                  onClick={() => actualizarCantidad(item.id, item.cantidad + 1)}
                  className="w-7 h-7 flex items-center justify-center rounded-md bg-white hover:bg-stone-200 text-stone-700 font-bold text-sm shadow-xs transition-colors cursor-pointer"
                  aria-label="Sumar uno"
                >
                  +
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Formulario rápido para personalizar WhatsApp y Resumen */}
      {carrito.length > 0 && (
        <div className="pt-3 border-t border-stone-200 space-y-3">
          {/* Datos opcionales para el mensaje */}
          <div className="space-y-2 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
            <p className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider">
              Tus datos para el mensaje (opcional):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Tu Nombre"
                value={nombreCliente}
                onChange={(e) => setNombreCliente(e.target.value)}
                className="w-full text-xs p-2 rounded border border-stone-300 bg-white focus:outline-none focus:ring-1 focus:ring-amber-800"
              />
              <input
                type="text"
                placeholder="Barrio / Ciudad"
                value={localidad}
                onChange={(e) => setLocalidad(e.target.value)}
                className="w-full text-xs p-2 rounded border border-stone-300 bg-white focus:outline-none focus:ring-1 focus:ring-amber-800"
              />
            </div>
          </div>

          {/* Totales */}
          <div className="space-y-1">
            {ahorroTotal > 0 && (
              <div className="flex justify-between text-xs text-emerald-700 font-medium bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                <span>Ahorro por precios mayoristas:</span>
                <span className="font-bold">-${ahorroTotal.toLocaleString('es-AR')}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-1">
              <span className="font-medium text-stone-700 text-sm">Total estimado:</span>
              <span className="font-extrabold text-2xl text-stone-900 tracking-tight">
                ${total.toLocaleString('es-AR')}
              </span>
            </div>
          </div>

          {/* Botón enviar por WhatsApp */}
          <button
            onClick={enviarPedido}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 text-sm cursor-pointer active:scale-98"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-5.805 1.554zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
            </svg>
            <span>Pedir por WhatsApp</span>
          </button>

          <p className="text-[11px] text-center text-stone-500">
            Al tocar el botón se abrirá WhatsApp con el pedido listo para enviar.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Vista de escritorio fija en panel */}
      <div className="hidden md:block p-5 bg-white/95 backdrop-blur-md rounded-2xl border border-stone-200/90 shadow-2xl sticky top-6 max-h-[calc(100vh-3rem)]">
        {contenidoCarrito}
      </div>

      {/* Vista Móvil: Drawer deslizable con Backdrop */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end">
          {/* Backdrop oscurecido */}
          <div
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />

          {/* Panel deslizable desde la derecha o abajo */}
          <div className="relative w-full max-w-md bg-white h-full max-h-screen flex flex-col p-5 shadow-2xl z-10 animate-in slide-in-from-right duration-200">
            {contenidoCarrito}
          </div>
        </div>
      )}
    </>
  );
}