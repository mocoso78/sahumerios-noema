'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';

export default function TiendaPublica() {
  const [productosData, setProductosData] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  
  const [carrito, setCarrito] = useState<any[]>([]);
  const [categoriaActiva, setCategoriaActiva] = useState('Todos');
  const [busqueda, setBusqueda] = useState('');
  
  const [productoSeleccionado, setProductoSeleccionado] = useState<any | null>(null);
  const [imagenActiva, setImagenActiva] = useState<string>(''); 
  
  const [notificacion, setNotificacion] = useState<any | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const numeroWhatsApp = "5491136179372"; 
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const cargarProductos = async () => {
      try {
        const { data, error } = await supabase
          .from('productos')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (data) setProductosData(data);
      } catch (error) {
        console.error('Error al cargar los productos:', error);
      } finally {
        setCargando(false);
      }
    };
    cargarProductos();
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setIsInstallable(false);
    setDeferredPrompt(null);
  };

  const categorias = ['Todos', ...Array.from(new Set(productosData.map(p => p.categoria)))];

  const agregarAlCarrito = (producto: any) => {
    const existe = carrito.find((item) => item.id === producto.id);
    if (existe) {
      setCarrito(carrito.map((item) => item.id === producto.id ? { ...item, cantidad: (Number(item.cantidad) || 0) + 1 } : item));
    } else {
      setCarrito([...carrito, { ...producto, cantidad: 1 }]);
    }
    setNotificacion(producto);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setNotificacion(null), 4000);
  };

  const actualizarCantidad = (id: string, cantidad: number | string) => {
    if (cantidad === 0 || (typeof cantidad === 'number' && cantidad < 0)) {
      setCarrito(carrito.filter(item => item.id !== id));
    } else {
      setCarrito(carrito.map(item => item.id === id ? { ...item, cantidad } : item));
    }
  };

  const productosFiltrados = productosData.filter(producto => {
    const coincideCategoria = categoriaActiva === 'Todos' || producto.categoria === categoriaActiva;
    const coincideBusqueda = producto.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return coincideCategoria && coincideBusqueda;
  });

  let subtotal = 0;
  let subtotalSujetoADescuento = 0; 
  let unidadesSujetasADescuento = 0;
  let totalUnidadesCarrito = 0;

  const carritoProcesado = carrito.map(item => {
    let precioAplicado = item.precio_minorista;
    let esMayorista = false;
    const cantNum = Number(item.cantidad) || 0; 
    
    totalUnidadesCarrito += cantNum;
    if (item.precio_mayorista && item.cantidad_minima_mayorista && cantNum >= item.cantidad_minima_mayorista) {
      precioAplicado = item.precio_mayorista;
      esMayorista = true;
    }
    const subtotalItem = precioAplicado * cantNum;
    subtotal += subtotalItem;
    
    if (!esMayorista) {
      subtotalSujetoADescuento += subtotalItem;
      unidadesSujetasADescuento += cantNum;
    }
    return { ...item, precioAplicado, subtotalItem, esMayorista, cantNum };
  });

  const esCompraSurtida = carrito.length > 1;
  let porcentajeDescuento = 0;
  if (unidadesSujetasADescuento >= 50) porcentajeDescuento = 8;
  else if (unidadesSujetasADescuento >= 20) porcentajeDescuento = 5;

  const montoDescuento = (subtotalSujetoADescuento * porcentajeDescuento) / 100;
  const totalFinal = subtotal - montoDescuento;

  const enviarPedido = () => {
    let mensaje = "Hola Sahumerios Noema! 👋 Quiero hacer el siguiente pedido:\n\n";
    carritoProcesado.forEach((item) => {
      if (item.cantNum > 0) mensaje += `- ${item.cantNum}x ${item.nombre} -> $${item.subtotalItem}\n`;
    });
    if (porcentajeDescuento > 0 && montoDescuento > 0) {
      mensaje += `\nSubtotal: $${subtotal}\n`;
      mensaje += `🎁 Descuento ${porcentajeDescuento}% (en artículos surtidos): -$${montoDescuento.toFixed(0)}\n`;
    }
    mensaje += `\n*Total a pagar: $${totalFinal.toFixed(0)}*\n\n¿Tienen stock disponible?`;
    window.open(`https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensaje)}`, '_blank');
  };

  const abrirModalProducto = (producto: any) => {
    setProductoSeleccionado(producto);
    setImagenActiva(producto.imagen);
  };

  const ControlesCantidad = ({ id, cantidadActual }: { id: string, cantidadActual: number }) => (
    <div className="flex items-center bg-white rounded-full border-2 border-gray-200 h-10 w-fit overflow-hidden">
      <button onClick={(e) => { e.stopPropagation(); actualizarCantidad(id, cantidadActual - 1); }} className="text-gray-600 w-10 h-full flex items-center justify-center font-bold hover:bg-gray-100 transition-colors">-</button>
      <input 
        type="text" inputMode="numeric" value={cantidadActual} onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const val = e.target.value;
          if (val === '') actualizarCantidad(id, ''); 
          else { const num = parseInt(val, 10); if (!isNaN(num)) actualizarCantidad(id, num); }
        }}
        onBlur={() => { if (!cantidadActual || cantidadActual <= 0) actualizarCantidad(id, 0); }}
        className="w-10 h-full text-center bg-transparent text-sm font-bold focus:outline-none border-x border-gray-100"
      />
      <button onClick={(e) => { e.stopPropagation(); actualizarCantidad(id, cantidadActual + 1); }} className="text-gray-600 w-10 h-full flex items-center justify-center font-bold hover:bg-gray-100 transition-colors">+</button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f5f2] font-sans flex flex-col relative">
      <style dangerouslySetInnerHTML={{__html: `
        div[id^="netlify"], a[href*="netlify.com/badge"], iframe[src*="netlify"] { display: none !important; opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; }
      `}} />

      {notificacion && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-auto sm:right-6 sm:top-24 bg-[#fdfbf7] border border-[#eaddcd] p-4 shadow-2xl z-[9999] w-[90%] sm:w-80 rounded-sm font-serif transition-all duration-300">
          <button onClick={() => setNotificacion(null)} className="absolute top-3 right-3 text-stone-800 hover:text-black font-bold text-lg leading-none">✕</button>
          <div className="flex gap-4 items-center">
            <div className="w-16 h-16 bg-white border border-gray-100 flex-shrink-0 flex items-center justify-center">
               <img src={notificacion.imagen} alt="Miniatura" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 pr-4">
              <h4 className="text-[10px] sm:text-xs text-stone-600 uppercase mb-1 leading-tight">{notificacion.nombre}</h4>
              <p className="text-[11px] text-stone-500 mb-1">1 x ${notificacion.precio_minorista}</p>
              <p className="text-xs font-bold text-[#4a3623]">¡Agregado al carrito!</p>
            </div>
          </div>
          <hr className="my-3 border-[#eaddcd]" />
          <div className="flex justify-between items-center mb-4">
            <span className="text-[13px] font-bold text-[#3d2b1f]">Total ({totalUnidadesCarrito}):</span>
            <span className="text-[14px] font-bold text-[#3d2b1f]">${totalFinal.toFixed(0)}</span>
          </div>
          <button onClick={() => { setNotificacion(null); setProductoSeleccionado(null); document.getElementById('zona-carrito')?.scrollIntoView({ behavior: 'smooth' }); }} className="w-full bg-[#4a3623] hover:bg-[#322315] text-white py-2.5 text-xs font-bold tracking-widest uppercase">Ver Carrito</button>
        </div>
      )}

      <header className="bg-white border-b py-3 px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src="/img/logo.png" alt="Logo" className="w-12 h-12 rounded-full object-cover" onError={(e) => e.currentTarget.style.display='none'} />
          <div>
            <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">Sahumerios Noema <span className="text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded-full hidden sm:inline-block">Mayor y Menor</span></h1>
            <p className="text-xs text-gray-500">Taller de Yeso & Aromas</p>
          </div>
        </div>
        {isInstallable && (
          <button onClick={handleInstallClick} className="flex items-center gap-2 bg-[#00a650] hover:bg-green-600 text-white text-sm font-bold py-2 px-4 rounded-full shadow">📲 Instalar App</button>
        )}
      </header>

      <div className="bg-[#2c1e16] text-white p-6 md:p-8">
        <h2 className="text-xl md:text-2xl font-bold mb-2">✨ Piezas de Yeso & Sahumerios Artesanales</h2>
        <p className="text-sm text-gray-300 max-w-2xl">Descubrí nuestro catálogo de macetas, alhajeros, hornitos, cascadas de humo y sahumerios. Compras por menor y mayor.</p>
      </div>

      <div className="bg-white border-b p-4 flex flex-col sm:flex-row gap-4 items-center sticky top-0 z-10 shadow-sm">
        <input type="text" placeholder="🔍 Buscar por nombre o aroma..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="w-full sm:w-72 border border-gray-300 rounded-full px-4 py-2 text-sm focus:outline-none focus:border-orange-500"/>
<div className="flex items-center gap-2 overflow-x-auto w-full pb-2 sm:pb-0 scrollbar-hide">
  {categorias.map(cat => (
    <button
      key={cat}
      onClick={() => setCategoriaActiva(cat)}
      className={`px-4 py-1.5 rounded-full text-sm font-medium border whitespace-nowrap shrink-0 transition-colors ${
        categoriaActiva === cat
          ? 'bg-[#3c2a20] text-white border-[#3c2a20]'
          : 'bg-white text-gray-700 border-gray-300'
      }`}
    >
      {cat}
    </button>
  ))}
</div>     </div>

      <div className="max-w-7xl mx-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6 flex-1 w-full relative">
        <div className="flex-1 pb-20 lg:pb-0">
          <div className="mb-4 flex items-center justify-between">
            <div className="inline-block bg-[#3c2a20] text-white text-xs font-bold px-3 py-1.5 rounded-md">✨ Productos ({productosFiltrados.length})</div>
          </div>
          
          {cargando ? (
            <div className="flex justify-center items-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#984a23]"></div></div>
          ) : productosFiltrados.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-gray-200"><p className="text-4xl mb-3">📦</p><h3 className="text-lg font-bold text-gray-800">El catálogo está vacío</h3></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {productosFiltrados.map((producto: any) => {
                const itemEnCarrito = carrito.find(item => item.id === producto.id);
                return (
                  <div key={producto.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                    <div className="relative h-48 bg-[#2c1e16] cursor-pointer group" onClick={() => abrirModalProducto(producto)}>
                      <img src={producto.imagen} alt={producto.nombre} className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" onError={(e) => e.currentTarget.src = 'https://via.placeholder.com/300x200?text=Sin+Foto'} />
                      <span className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">{producto.categoria.split(' ')[0]}</span>
                      
                      {producto.imagenes && producto.imagenes.length > 0 && (
                        <span className="absolute top-2 right-2 bg-black/70 text-white text-[10px] px-2 py-1 rounded flex items-center gap-1">
                          📸 +{producto.imagenes.length}
                        </span>
                      )}

                      <span className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded flex items-center gap-1 group-hover:bg-black transition-colors">
                        🔍 Ver detalles
                      </span>
                    </div>

                    <div className="p-4 flex flex-col flex-1 justify-between">
                      <div>
                        <h3 className="font-bold text-gray-800 mb-2 leading-tight cursor-pointer hover:text-[#ff6600]" onClick={() => abrirModalProducto(producto)}>{producto.nombre}</h3>
                        <p className="text-xl font-bold text-gray-900 mb-1">${producto.precio_minorista} <span className="text-xs font-normal text-gray-500">por menor</span></p>
                        {producto.precio_mayorista && (
                          <div className="bg-orange-50 border border-orange-100 rounded p-1.5 inline-block mb-4">
                            <p className="text-xs text-orange-800 font-semibold">🔥 Mayorista: ${producto.precio_mayorista} <span className="font-normal">({producto.cantidad_minima_mayorista}+ u.)</span></p>
                          </div>
                        )}
                      </div>
                      
                      {itemEnCarrito ? (
                        <ControlesCantidad id={producto.id} cantidadActual={itemEnCarrito.cantidad} />
                      ) : (
                        <button onClick={() => agregarAlCarrito(producto)} className="w-full bg-[#1a1a1a] hover:bg-black text-white font-semibold py-2.5 rounded-full transition-colors text-sm mt-2">+ Añadir al pedido</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Zona Carrito */}
        <div className="w-full lg:w-[350px]" id="zona-carrito">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 sticky top-24">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">🛍️ Tu Pedido</h2>
            {carrito.length === 0 ? (
              <div className="text-center py-8 text-gray-400"><p className="text-4xl mb-2">🛒</p><p className="font-medium text-gray-600">Tu canasto está vacío</p></div>
            ) : (
              <>
                <div className="mb-5">
                  <p className="text-[#00a650] font-bold text-sm mb-2 tracking-wide">¡LLEVÁ MÁS, PAGÁ MENOS!</p>
                  <div className="bg-[#f5f5f5] rounded overflow-hidden text-sm border border-gray-100">
                    <div className={`flex justify-between p-2.5 border-b border-white transition-colors ${porcentajeDescuento === 5 ? 'bg-green-100 text-green-800' : 'text-gray-700'}`}><span className="font-bold text-[15px]">5% OFF</span><span className="text-[13px] text-right mt-0.5">comprando 20 unidades surtidas</span></div>
                    <div className={`flex justify-between p-2.5 transition-colors ${porcentajeDescuento === 8 ? 'bg-green-100 text-green-800' : 'text-gray-700'}`}><span className="font-bold text-[15px]">8% OFF</span><span className="text-[13px] text-right mt-0.5">comprando 50 unidades surtidas</span></div>
                  </div>
                  {unidadesSujetasADescuento > 0 && unidadesSujetasADescuento < 50 && (esCompraSurtida || unidadesSujetasADescuento < 20) && (
                    <p className="text-xs text-gray-500 mt-2 text-right">
                      Tenés <b>{unidadesSujetasADescuento}</b> {unidadesSujetasADescuento === 1 ? 'unidad surtida' : 'unidades surtidas'}. 
                      {unidadesSujetasADescuento < 20 ? ` ¡Sumá ${20 - unidadesSujetasADescuento} más para el 5% OFF!` : ` ¡Sumá ${50 - unidadesSujetasADescuento} más para el 8% OFF!`}
                    </p>
                  )}
                </div>

                <div className="max-h-96 overflow-y-auto pr-2 mb-4">
                  {carritoProcesado.map(item => (
                    <div key={item.id} className="flex flex-col mb-4 border-b pb-4 border-gray-100">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1 pr-2">
                          <p className="text-sm font-semibold text-gray-800 leading-tight">{item.nombre}</p>
                          <p className="text-xs text-gray-500 mt-0.5">${item.precioAplicado} c/u {item.esMayorista && <span className="text-[#ff6600] font-bold">🔥</span>}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <ControlesCantidad id={item.id} cantidadActual={item.cantidad} />
                        <button onClick={() => actualizarCantidad(item.id, 0)} className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2.5 rounded-full transition-all">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="border-t pt-4 mb-4">
                  {porcentajeDescuento > 0 && montoDescuento > 0 && (
                    <>
                      <div className="flex justify-between items-center text-sm text-gray-500 mb-1"><span>Subtotal:</span><span className="line-through">${subtotal.toFixed(0)}</span></div>
                      <div className="flex justify-between items-center text-xs text-[#00a650] mb-2 font-bold"><span>Descuento {porcentajeDescuento}% (solo surtidos):</span><span className="text-sm">-${montoDescuento.toFixed(0)}</span></div>
                    </>
                  )}
                  <div className="flex justify-between items-center"><span className="font-bold text-gray-600">Total Final:</span><span className="font-bold text-2xl text-green-600">${totalFinal.toFixed(0)}</span></div>
                </div>

                <button onClick={enviarPedido} className="w-full bg-[#00a650] hover:bg-green-600 text-white font-bold py-3.5 rounded-full shadow-md">Pedir por WhatsApp 💬</button>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="bg-[#2c1e16] text-gray-300 py-10 px-6 border-t-4 border-[#984a23] mt-auto pb-28 lg:pb-10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
          <div><h3 className="text-white font-bold text-lg mb-3 flex items-center gap-2">📍 Retiros y Envíos</h3><p className="text-sm mb-2 text-gray-400">Punto de retiro sin cargo en <b className="text-white">Villa de Mayo</b>.</p></div>
          <div><h3 className="text-white font-bold text-lg mb-3 flex items-center gap-2">💳 Medios de Pago</h3><p className="text-sm mb-2 text-gray-400">• Efectivo al retirar</p><p className="text-sm mb-2 text-gray-400">• Transferencia Bancaria</p></div>
          <div><h3 className="text-white font-bold text-lg mb-3 flex items-center gap-2">💬 Contacto</h3><p className="text-sm mb-2 text-gray-400">WhatsApp: +{numeroWhatsApp}</p><p className="text-sm text-gray-400">Instagram: @sahumerios.noema</p></div>
        </div>
      </footer>

      {carrito.length > 0 && (
        <button onClick={() => { document.getElementById('zona-carrito')?.scrollIntoView({ behavior: 'smooth' }); }} className="lg:hidden fixed bottom-24 right-6 bg-white border-2 border-[#00a650] text-[#00a650] p-3.5 rounded-full shadow-2xl z-[900] flex items-center justify-center hover:scale-105">
          <span className="text-2xl leading-none">🛒</span>
          <span className="absolute -top-2 -right-2 bg-[#ff6600] text-white font-bold w-6 h-6 flex items-center justify-center rounded-full text-[11px] border-2 border-white">{carrito.length}</span>
        </button>
      )}

      {/* MODAL DEL PRODUCTO */}
      {productoSeleccionado && (
        <div className="fixed inset-0 bg-black/80 z-[1000] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setProductoSeleccionado(null)}>
          <div className="bg-white rounded-2xl w-full sm:max-w-3xl h-auto flex flex-col md:flex-row overflow-hidden shadow-2xl relative max-h-[90vh]" onClick={e => e.stopPropagation()}>
            <button className="absolute top-4 right-4 bg-white/90 backdrop-blur w-8 h-8 rounded-full flex items-center justify-center font-bold text-gray-700 z-10 shadow hover:bg-gray-200" onClick={() => setProductoSeleccionado(null)}>✕</button>
            
{/* Sector de Fotos */}
            <div className="relative w-full md:w-1/2 bg-[#2c1e16] shrink-0 flex items-center justify-center">
              <div className="relative w-full h-64 sm:h-80 md:h-full md:min-h-[380px] flex items-center justify-center">
                {(() => {
                  const todasLasFotos = Array.from(
                    new Set(
                      [productoSeleccionado.imagen, ...(productoSeleccionado.imagenes || [])].filter(
                        (f): f is string => Boolean(f)
                      )
                    )
                  );
                  const indiceActual = Math.max(0, todasLasFotos.indexOf(imagenActiva || ''));

                  return (
                    <>
                      <img
                        src={imagenActiva || todasLasFotos[0]}
                        alt={productoSeleccionado.nombre}
                        className="w-full h-full object-contain transition-opacity duration-300"
                        onError={(e) => {
                          e.currentTarget.src = 'https://via.placeholder.com/600x400?text=Sin+Foto';
                        }}
                      />

                      {todasLasFotos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const anterior = (indiceActual - 1 + todasLasFotos.length) % todasLasFotos.length;
                              setImagenActiva(todasLasFotos[anterior]);
                            }}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/80 text-white w-9 h-9 rounded-full flex items-center justify-center text-2xl leading-none pb-0.5 backdrop-blur-sm transition z-10"
                            aria-label="Foto anterior"
                          >
                            ‹
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const siguiente = (indiceActual + 1) % todasLasFotos.length;
                              setImagenActiva(todasLasFotos[siguiente]);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/80 text-white w-9 h-9 rounded-full flex items-center justify-center text-2xl leading-none pb-0.5 backdrop-blur-sm transition z-10"
                            aria-label="Foto siguiente"
                          >
                            ›
                          </button>

                          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs font-medium px-2.5 py-0.5 rounded-full backdrop-blur-sm z-10">
                            {indiceActual + 1} / {todasLasFotos.length}
                          </div>
                        </>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Sector de Información */}
            <div className="w-full md:w-1/2 flex flex-col relative bg-white overflow-y-auto">
              <div className="p-4 sm:p-6 bg-white shrink-0">
                <span className="inline-block text-[11px] font-bold text-[#ff6600] bg-orange-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1.5">
                  {productoSeleccionado.categoria}
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2 leading-snug">
                  {productoSeleccionado.nombre}
                </h2>

                {productoSeleccionado.descripcion && (
                  <p className="text-sm text-gray-600 mb-3.5 leading-relaxed border-b border-gray-100 pb-3.5 whitespace-pre-line">
                    {productoSeleccionado.descripcion}
                  </p>
                )}

                {productoSeleccionado.precio_mayorista && (
                  <div className="bg-orange-50 border border-orange-100 border-l-4 border-l-[#ff6600] px-3.5 py-2.5 rounded-r-lg">
                    <p className="text-sm sm:text-base font-bold text-orange-900">
                      🔥 Mega oferta: ${productoSeleccionado.precio_mayorista}
                    </p>
                    <p className="text-xs text-orange-700 mt-0.5">
                      Llevando {productoSeleccionado.cantidad_minima_mayorista} unidades o más de este producto.
                    </p>
                  </div>
                )}
              </div>
              
              <div className="mt-auto border-t border-gray-200 bg-white p-4 flex items-center justify-between gap-4 z-20 shadow-inner">
                <div className="text-2xl font-black text-[#ff6600] whitespace-nowrap">
                  ${productoSeleccionado.precio_minorista}
                </div>
                
                <div className="flex-1 flex justify-end">
                  {carrito.find(item => item.id === productoSeleccionado.id) ? (
                    <div className="flex flex-wrap items-center gap-2 justify-end w-full">
                      <ControlesCantidad id={productoSeleccionado.id} cantidadActual={carrito.find(item => item.id === productoSeleccionado.id).cantidad} />
                      <button onClick={() => { setProductoSeleccionado(null); document.getElementById('zona-carrito')?.scrollIntoView({ behavior: 'smooth' }); }} className="bg-[#ff6600] hover:bg-orange-600 text-white font-bold px-4 py-2.5 rounded-full transition-colors shadow-md text-sm whitespace-nowrap">Ver Carrito</button>
                    </div>
                  ) : (
                    <button onClick={() => agregarAlCarrito(productoSeleccionado)} className="bg-[#1a1a1a] hover:bg-black text-white font-bold px-6 py-2.5 rounded-full transition-colors shadow-md text-sm whitespace-nowrap">Añadir al pedido</button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}