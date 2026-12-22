import React, { useState, useRef } from 'react';
import { X, Upload, Trash2, Loader2, BookmarkCheck } from 'lucide-react';
import { Vehicle, VehicleOwnership, VehicleStatus } from '../types';
import { compressImageToBase64 } from '../utils/imageCompressor';
import { formatARS, getTodayISO } from '../utils/formatters';

interface VehicleModalProps {
  vehicle?: Vehicle | null;
  initialMode?: 'edit' | 'reserve';
  onClose: () => void;
  onSave: (vehicle: Vehicle) => Promise<void>;
}

export const VehicleModal: React.FC<VehicleModalProps> = ({
  vehicle,
  initialMode = 'edit',
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(vehicle);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nombre, setNombre] = useState(vehicle?.nombre || '');
  const [marca, setMarca] = useState(
    vehicle?.marca || vehicle?.nombre.split(/[\s-]+/)[0] || ''
  );
  const [modelo, setModelo] = useState(vehicle?.modelo || '');
  const [categoria, setCategoria] = useState<string>(
    vehicle?.categoria || 'Moto'
  );
  const [modalidad, setModalidad] = useState<VehicleOwnership>(
    vehicle?.esConsignacion || vehicle?.modalidad === 'consignacion'
      ? 'consignacion'
      : 'propio'
  );
  const [anio, setAnio] = useState<number>(vehicle?.anio || new Date().getFullYear());
  const [kilometraje, setKilometraje] = useState(vehicle?.kilometraje || '');
  const [cantidad, setCantidad] = useState<number>(
    Math.max(1, vehicle?.cantidad || 1)
  );
  const [detalles, setDetalles] = useState(vehicle?.detalles || '');
  const [costo, setCosto] = useState<string>(vehicle ? String(vehicle.costo) : '');
  const [gananciaManual, setGananciaManual] = useState<string>(
    vehicle?.gananciaConsignacion !== undefined
      ? String(vehicle.gananciaConsignacion)
      : vehicle?.modalidad === 'consignacion'
        ? String(Math.max(0, vehicle.precioContado - vehicle.costo))
        : ''
  );
  const [precioContado, setPrecioContado] = useState<string>(
    vehicle ? String(vehicle.precioContado) : ''
  );
  const [estado, setEstado] = useState<VehicleStatus>(
    initialMode === 'reserve' ? 'senado' : vehicle?.estado || 'disponible'
  );
  const [fotos, setFotos] = useState<string[]>(vehicle?.fotos || []);

  // Reserva fields
  const [interesado, setInteresado] = useState(vehicle?.reserva?.interesado || '');
  const [reservaTel, setReservaTel] = useState(vehicle?.reserva?.telefono || '');
  const [montoSena, setMontoSena] = useState<string>(
    vehicle?.reserva?.montoSena ? String(vehicle.reserva.montoSena) : ''
  );
  const [fechaSena, setFechaSena] = useState(vehicle?.reserva?.fecha || getTodayISO());
  const [obsSena, setObsSena] = useState(vehicle?.reserva?.observaciones || '');

  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const costoNum = Number(costo) || 0;
  const gananciaManualNum = Number(gananciaManual) || 0;
  const precioNum =
    modalidad === 'consignacion'
      ? Number(precioContado) || costoNum + gananciaManualNum
      : Number(precioContado) || 0;
  const gananciaEstimada =
    modalidad === 'consignacion' ? gananciaManualNum : precioNum - costoNum;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setCompressing(true);
    setError('');
    try {
      const compressed: string[] = [];
      for (const file of Array.from(files)) {
        const b64 = await compressImageToBase64(file, 800, 0.78);
        compressed.push(b64);
      }
      setFotos((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al comprimir imagen.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removePhoto = (index: number) => {
    setFotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError('Ingresá el nombre de la unidad.');
      return;
    }
    if (precioNum <= 0) {
      setError('Ingresá un precio de venta de contado válido.');
      return;
    }
    if (estado === 'senado' && !interesado.trim()) {
      setError('Ingresá el nombre del interesado para registrar la seña.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const newVehicle: Vehicle = {
        id: vehicle?.id || `veh-${Date.now()}`,
        nombre: nombre.trim().toUpperCase(),
        marca: marca.trim().toUpperCase() || nombre.trim().split(/[\s-]+/)[0]?.toUpperCase(),
        modelo: modelo.trim() || nombre.trim(),
        categoria: categoria.trim() || 'Otro',
        modalidad,
        esConsignacion: modalidad === 'consignacion',
        ...(modalidad === 'consignacion'
          ? { gananciaConsignacion: gananciaManualNum }
          : {}),
        anio: Number(anio) || new Date().getFullYear(),
        kilometraje: kilometraje.trim(),
        cantidad: Math.max(1, Number(cantidad) || 1),
        detalles: detalles.trim(),
        fotos,
        costo: costoNum,
        precioContado: precioNum,
        estado,
        operacionId: estado === 'vendido' ? vehicle?.operacionId : undefined,
        clienteId: estado === 'vendido' ? vehicle?.clienteId : undefined,
        reserva:
          estado === 'senado'
            ? {
                interesado: interesado.trim().toUpperCase(),
                telefono: reservaTel.trim(),
                montoSena: Number(montoSena) || 0,
                fecha: fechaSena,
                observaciones: obsSena.trim(),
              }
            : undefined,
        createdAt: vehicle?.createdAt || now,
        updatedAt: now,
      };
      await onSave(newVehicle);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la unidad.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              {initialMode === 'reserve'
                ? 'Registrar Seña / Reserva'
                : isEditing
                  ? 'Editar Unidad'
                  : 'Agregar Unidad al Stock'}
            </h2>
            <p className="text-xs text-zinc-500">
              Carga rápida • Compresión automática de fotos (máx. 800px WebP)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Fotos */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-zinc-600">
                Fotos del Vehículo (máx. 4, se comprimen en Base64)
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing || fotos.length >= 4}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 disabled:opacity-50 cursor-pointer"
              >
                {compressing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {compressing ? 'Comprimiendo...' : 'Subir Foto'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>

            {fotos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {fotos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative group aspect-video rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100"
                  >
                    <img
                      src={src}
                      alt={`Foto ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer shadow-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-zinc-300 hover:border-[#DC2626] rounded-xl py-5 text-center cursor-pointer transition-colors bg-zinc-50"
              >
                <p className="text-xs text-zinc-500">
                  Tocá para seleccionar fotos desde el celular o PC
                </p>
              </div>
            )}
          </div>

          {/* Datos principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Nombre / Título de la Unidad *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: HONDA WAVE S - 110cc o MONOPATÍN KEPOW D3"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Marca (para Catálogo Público)
              </label>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej: HONDA, YAMAHA, BENELLI"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Tipo / Categoría (libre o sugerido)
              </label>
              <input
                type="text"
                list="vehicle-categories-list"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                placeholder="Ej: Moto, Cuatriciclo, Triciclo, Celular..."
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
              />
              <datalist id="vehicle-categories-list">
                <option value="Moto" />
                <option value="Auto" />
                <option value="Cuatriciclo" />
                <option value="Triciclo" />
                <option value="Monopatín" />
                <option value="Camioneta" />
                <option value="Celular" />
                <option value="Otro" />
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Modelo
              </label>
              <input
                type="text"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ej: Wave 110 S"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Año
                </label>
                <input
                  type="number"
                  value={anio}
                  onChange={(e) => setAnio(Number(e.target.value))}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Kilometraje
                </label>
                <input
                  type="text"
                  value={kilometraje}
                  onChange={(e) => setKilometraje(e.target.value)}
                  placeholder="Ej: 6.000 km"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Stock (Cant.)
                </label>
                <input
                  type="number"
                  min={1}
                  value={cantidad}
                  onChange={(e) =>
                    setCantidad(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm font-bold text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
                />
              </div>
            </div>

            <div className="sm:col-span-2 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-zinc-600">
                  Modalidad de Stock
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modalidad === 'consignacion'}
                    onChange={(e) =>
                      setModalidad(e.target.checked ? 'consignacion' : 'propio')
                    }
                    className="accent-indigo-600 w-4 h-4"
                  />
                  Unidad en consignación
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModalidad('propio')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    modalidad === 'propio'
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Vehículo Propio
                </button>
                <button
                  type="button"
                  onClick={() => setModalidad('consignacion')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    modalidad === 'consignacion'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  En Consignación
                </button>
              </div>
            </div>

            {modalidad === 'propio' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Costo del Vehículo (Inversión $) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={costo}
                    onChange={(e) => setCosto(e.target.value)}
                    placeholder="2150000"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Precio Venta de Contado ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={precioContado}
                    onChange={(e) => setPrecioContado(e.target.value)}
                    placeholder="2650000"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-indigo-700 mb-1.5">
                    Costo en Consignación (Costo de venta $) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={costo}
                    onChange={(e) => {
                      const nextCost = e.target.value;
                      setCosto(nextCost);
                      setPrecioContado(
                        String((Number(nextCost) || 0) + (Number(gananciaManual) || 0))
                      );
                    }}
                    placeholder="2000000"
                    className="w-full bg-indigo-50/50 border border-indigo-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-emerald-700 mb-1.5">
                    Ganancia Estimada Manual ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={gananciaManual}
                    onChange={(e) => {
                      const nextGain = e.target.value;
                      setGananciaManual(nextGain);
                      setPrecioContado(
                        String((Number(costo) || 0) + (Number(nextGain) || 0))
                      );
                    }}
                    placeholder="300000"
                    className="w-full bg-emerald-50/50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Precio Final de Venta al Público ($)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={precioContado}
                    onChange={(e) => setPrecioContado(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
                  />
                </div>
              </>
            )}
          </div>

          {/* Margen calculado en vivo */}
          <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-3 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">Ganancia estimada de contado (por unidad):</span>
              <span
                className={`font-bold text-sm ${
                  gananciaEstimada >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {formatARS(gananciaEstimada)}
              </span>
            </div>
            {modalidad === 'propio' && cantidad > 1 && (
              <div className="flex items-center justify-between pt-1 border-t border-zinc-200 text-[11px]">
                <span className="text-zinc-500">
                  Inversión total en stock ({cantidad} × {formatARS(costoNum)}):
                </span>
                <span className="font-bold text-zinc-900">
                  {formatARS(costoNum * cantidad)}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1.5">
              Detalles Técnicos / Observaciones
            </label>
            <textarea
              rows={2}
              value={detalles}
              onChange={(e) => setDetalles(e.target.value)}
              placeholder="Cilindrada, estado general, documentación..."
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626] focus:bg-white"
            />
          </div>

          {/* Estado */}
          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1.5">
              Estado en Stock
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'disponible', label: 'Disponible', active: 'border-emerald-500 bg-emerald-50 text-emerald-700' },
                  { id: 'senado', label: 'Señado / Reservado', active: 'border-amber-500 bg-amber-50 text-amber-800' },
                  { id: 'vendido', label: 'Vendido / Financiado', active: 'border-rose-500 bg-rose-50 text-rose-700' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEstado(opt.id)}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    estado === opt.id
                      ? opt.active
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {vehicle?.estado === 'vendido' && estado !== 'vendido' && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
                Al volver esta unidad a <strong>{estado === 'disponible' ? 'Disponible' : 'Señado'}</strong>, se desvinculará del estado vendido y volverá a sumar en tu Stock Físico (la financiación del cliente NO se borra).
              </p>
            )}
          </div>

          {/* Datos de Seña / Reserva */}
          {estado === 'senado' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <BookmarkCheck className="w-4 h-4 text-amber-600" />
                Datos de Seña / Reserva
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-amber-800 mb-1">
                    Nombre del Interesado *
                  </label>
                  <input
                    type="text"
                    required
                    value={interesado}
                    onChange={(e) => setInteresado(e.target.value)}
                    placeholder="Nombre y Apellido"
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-800 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={reservaTel}
                    onChange={(e) => setReservaTel(e.target.value)}
                    placeholder="3858..."
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-800 mb-1">
                    Monto de Seña ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={montoSena}
                    onChange={(e) => setMontoSena(e.target.value)}
                    placeholder="100000"
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-800 mb-1">
                    Fecha de Seña
                  </label>
                  <input
                    type="date"
                    value={fechaSena}
                    onChange={(e) => setFechaSena(e.target.value)}
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-amber-800 mb-1">
                    Observaciones
                  </label>
                  <input
                    type="text"
                    value={obsSena}
                    onChange={(e) => setObsSena(e.target.value)}
                    placeholder="Ej: Retira el viernes, paga diferencia de contado..."
                    className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shadow-md shadow-[#DC2626]/20"
            >
              {saving ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Agregar al Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
