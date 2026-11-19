'use client';
import { useState, useEffect } from 'react';
import productosData from '../../data/productos.json';

export default function GeneradorPresupuestos() {
  const [cotizacion, setCotizacion] = useState<any[]>([]);
  const [nombreCliente, setNombreCliente] = useState('');
  const [fechaHoy, setFechaHoy] = useState('');
  
  // Estados para el producto personalizado
  const [customNombre, setCustomNombre] = useState('');
  const [customPrecio, setCustomPrecio] = useState('');
  const [customCantidad, setCustomCantidad] = useState('1');

  // Esto soluciona el error: calcula la fecha solo en el navegador del cliente
  useEffect(() => {
    setFechaHoy(new Date().toLocaleDateString('es-AR'));
  }, []);

  const agregarAlPresupuesto = (producto: any) => {
    const existe = cotizacion.find((item) => item.id === producto.id);
    if (existe) {
      setCotizacion(
        cotizacion.map((item) =>
          item.id === producto.id
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        )
      );
    } else {
      setCotizacion([...cotizacion, { ...producto, cantidad: 1 }]);
    }
  };

  const agregarItemPersonalizado = () => {
    if (!customNombre || !customPrecio || Number(customPrecio) <= 0) {
      alert("Por favor, ingresá un nombre y un precio válido para el ítem.");
      return;
    }
    
    const nuevoItem = {
      id: `custom_${Date.now()}`,
      nombre: `✨ ${customNombre} (Personalizado)`,
      precio_minorista: Number(customPrecio),
      precio_mayorista: null,
      cantidad_minima_mayorista: null,
      cantidad: Number(customCantidad) || 1
    };

    setCotizacion([...cotizacion, nuevoItem]);
    setCustomNombre('');
    setCustomPrecio('');
    setCustomCantidad('1');
  };

  const actualizarCantidad = (id: string, cantidad: number) => {
    if (cantidad <= 0) {
      setCotizacion(cotizacion.filter(item => item.id !== id));
    } else {
      setCotizacion(cotizacion.map(item => item.id === id ? { ...item, cantidad } : item));
    }
  };

  let total = 0;
  const cotizacionProcesada = cotizacion.map(item => {
    let precioAplicado = item.precio_minorista;
    if (item.precio_mayorista && item.cantidad_minima_mayorista && item.cantidad >= item.cantidad_minima_mayorista) {
      precioAplicado = item.precio_mayorista;
    }
    const subtotal = precioAplicado * item.cantidad;
    total += subtotal;
    return { ...item, precioAplicado, subtotal };
  });

  const enviarPresupuesto = () => {
    if (cotizacion.length === 0) return alert("Agregá productos al presupuesto");
    
    let mensaje = `Hola ${nombreCliente ? nombreCliente : ''}! 👋 Acá te comparto el presupuesto de *Sahumerios Noema*:\n\n`;
    
    cotizacionProcesada.forEach((item) => {
      mensaje += `🔸 ${item.cantidad}x ${item.nombre} -> $${item.subtotal}\n`;
    });

    mensaje += `\n*TOTAL: $${total}*\n\n`;
    mensaje += `Te adjunto también el archivo PDF con el detalle. ¡Avisame si querés confirmar el pedido!`;

    const url = `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  };

  const generarPDF = () => {
    if (cotizacion.length === 0) return alert("El presupuesto está vacío");
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 flex flex-col lg:flex-row gap-6 print:bg-white print:p-0">
      
      {/* Panel Izquierdo: Lista de Productos y Carga Personalizada */}
      <div className="flex-1 flex flex-col gap-6 print:hidden">
        
        {/* Caja para crear Ítem Personalizado */}
        <div className="bg-white p-6 rounded-lg shadow border border-slate-200 border-l-4 border-l-orange-500">
          <h3 className="text-lg font-bold mb-3 text-slate-800">✨ Agregar Ítem a Medida (Eventos/Combos)</h3>
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="text-xs text-slate-500 font-semibold mb-1 block">Descripción del pedido</label>
              <input 
                type="text" 
                placeholder="Ej: 30 Souvenirs Bautismo con tarjeta" 
                value={customNombre}
                onChange={(e) => setCustomNombre(e.target.value)}
                className="w-full border rounded p-2 text-sm"
              />
            </div>
            <div className="w-full sm:w-24">
              <label className="text-xs text-slate-500 font-semibold mb-1 block">Precio c/u ($)</label>
              <input 
                type="number" 
                placeholder="0.00" 
                value={customPrecio}
                onChange={(e) => setCustomPrecio(e.target.value)}
                className="w-full border rounded p-2 text-sm"
              />
            </div>
            <div className="w-full sm:w-20">
              <label className="text-xs text-slate-500 font-semibold mb-1 block">Cantidad</label>
              <input 
                type="number" 
                min="1"
                value={customCantidad}
                onChange={(e) => setCustomCantidad(e.target.value)}
                className="w-full border rounded p-2 text-sm"
              />
            </div>
            <button 
              onClick={agregarItemPersonalizado}
              className="w-full sm:w-auto bg-orange-500 hover:bg-orange-600 text-white font-bold py-2 px-4 rounded text-sm transition-colors"
            >
              Sumar al Presupuesto
            </button>
          </div>
        </div>

        {/* Lista del Catálogo Oficial */}
        <div className="bg-white p-6 rounded-lg shadow border border-slate-200 flex-1">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-3">
              <a 
                href="/admin" 
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 p-2 rounded-full transition-colors flex items-center justify-center w-8 h-8 font-bold text-lg" 
                title="Volver al Panel"
              >
                ←
              </a>
              <h2 className="text-xl font-bold text-slate-800">Catálogo Oficial</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-2">
            {productosData.map((producto) => (
              <div key={producto.id} className="border p-3 rounded flex justify-between items-center bg-slate-50 hover:bg-slate-100">
                <div>
                  <p className="font-semibold text-sm">{producto.nombre}</p>
                  <p className="text-xs text-slate-500">${producto.precio_minorista}</p>
                </div>
                <button 
                  onClick={() => agregarAlPresupuesto(producto)}
                  className="bg-blue-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-blue-600"
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Panel Derecho: El PDF exportable */}
      <div className="w-full lg:w-[450px] bg-white p-6 rounded-lg shadow border border-slate-200 sticky top-6 h-fit print:w-full print:shadow-none print:border-none print:p-0">
        
        <div className="flex items-center gap-3 mb-6 border-b pb-4">
          <img src="/img/logo.png" alt="Logo" className="w-12 h-12 rounded-full object-cover print:block" onError={(e) => e.currentTarget.style.display = 'none'} />
          <div>
            <h2 className="text-xl font-bold text-slate-800">Presupuesto Oficial</h2>
            <p className="text-xs text-slate-500">Sahumerios Noema {fechaHoy ? `• ${fechaHoy}` : ''}</p>
          </div>
        </div>
        
        <input 
          type="text" 
          placeholder="Nombre del cliente y motivo (opcional)" 
          value={nombreCliente}
          onChange={(e) => setNombreCliente(e.target.value)}
          className="w-full border rounded p-2 mb-4 text-sm font-semibold text-slate-700 print:border-none print:p-0 print:mb-2 print:text-lg"
        />

        <div className="min-h-[200px] max-h-[40vh] overflow-y-auto mb-4 print:max-h-full print:overflow-visible">
          {cotizacionProcesada.length === 0 ? (
            <p className="text-sm text-slate-400 italic print:hidden">No hay productos en el presupuesto.</p>
          ) : (
            cotizacionProcesada.map(item => (
              <div key={item.id} className="flex justify-between items-center mb-3 border-b pb-2 print:border-slate-300">
                <div className="flex-1 pr-2">
                  <p className="text-sm font-semibold leading-tight">{item.nombre}</p>
                  <p className="text-xs text-slate-500">${item.precioAplicado} c/u</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => actualizarCantidad(item.id, item.cantidad - 1)} className="bg-slate-200 px-2 rounded font-bold print:hidden">-</button>
                  <span className="text-sm font-bold w-6 text-center">{item.cantidad}</span>
                  <button onClick={() => actualizarCantidad(item.id, item.cantidad + 1)} className="bg-slate-200 px-2 rounded font-bold print:hidden">+</button>
                </div>
                <div className="font-bold text-sm ml-4">
                  ${item.subtotal}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t-2 border-slate-800 pt-4 mb-6 flex justify-between items-center">
          <span className="font-bold text-lg">Total Cotizado:</span>
          <span className="font-bold text-2xl text-green-600 print:text-black">${total}</span>
        </div>

        <div className="flex flex-col gap-3 print:hidden">
          <button 
            onClick={generarPDF}
            className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-3 rounded flex justify-center items-center gap-2"
          >
            📄 Guardar como PDF
          </button>
          
          <button 
            onClick={enviarPresupuesto}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded"
          >
            Compartir por WhatsApp 📲
          </button>
        </div>

      </div>
    </div>
  );
}