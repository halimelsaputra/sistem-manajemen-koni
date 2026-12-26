'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Trophy,
  Plus,
  Save,
  Search,
  X,
  CheckCircle2,
  UserPlus,
  Trash2,
  Pencil,
  Eye,
  Loader2,
  Check,
  MapPin,
  Camera,
  Medal,
  User
} from 'lucide-react';
import { MOCK_REGIONS } from '@/data/mockData';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FormSelect } from '@/components/ui/form-select';
import Pagination from '@/components/ui/pagination';
import ConfirmDeleteModal from '@/components/ui/confirm-delete-modal';

interface Cabor {
  id: number;
  nama_cabor: string;
}

interface CabangCabor {
  id: number;
  cabor_id: number;
  nama_cabang: string;
}

interface Atlet {
  id: number;
  nama_atlet: string;
  kabupaten_kota: string;
  cabor_id: number;
  nik?: string | null;
  jenis_kelamin?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  no_hp?: string | null;
  berat_badan?: number | null;
  alamat_lengkap?: string | null;
  foto_url?: string | null;
}

interface Prestasi {
  id: number;
  atlet_id: number;
  event_kejuaraan: string;
  tanggal: string;
  tingkat_lomba: string;
  mendali: string;
  atlet?: Atlet;
  cabang_cabor_id?: number | null;
  cabang_cabor?: { nama_cabang: string } | null;
}

type DeleteEntity = 'prestasi' | 'atlet' | 'cabor';

interface DeleteTarget {
  entity: DeleteEntity;
  id: number;
  name: string;
  phrase: string;
  description: string;
}

// Jumlah rekor per halaman (dipakai di fetch & footer pagination)
const PAGE_SIZE = 20;

// Opsi penanda "belum pilih" pada dropdown nomor pertandingan (cabang olahraga yang punya nomor pertandingan → WAJIB diisi)
const CABANG_PLACEHOLDER = '— Pilih Nomor Pertandingan —';

// Format tanggal DB (YYYY-MM-DD) → tampilan Indonesia (mis. 15 Jan 2024)
const formatTanggal = (t?: string): string => {
  if (!t) return '';
  const d = new Date(`${t}T00:00:00`);
  if (isNaN(d.getTime())) return t;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};

type AthletesSection = 'prestasi' | 'atlet' | 'cabor';

export default function AthletesPage({ section = 'prestasi' }: { section?: AthletesSection }) {
  const [activeSection, setActiveSection] = useState<AthletesSection>(section);
  const [prestasiList, setPrestasiList] = useState<Prestasi[]>([]);
  const [atletList, setAtletList] = useState<Atlet[]>([]);
  const [caborList, setCaborList] = useState<Cabor[]>([]);
  const [cabangList, setCabangList] = useState<CabangCabor[]>([]);

  // Filter state
  const [filterCabor, setFilterCabor] = useState('Semua Cabang Olahraga');
  const [filterDaerah, setFilterDaerah] = useState('Semua Daerah');
  const [searchQuery, setSearchQuery] = useState('');

  // Form Prestasi state
  const [selectedAtletName, setSelectedAtletName] = useState('');
  const [event, setEvent] = useState('');
  const [tanggal, setTanggal] = useState('');
  const [tingkat, setTingkat] = useState('Daerah');
  const [medali, setMedali] = useState('Emas');

  // Form Atlet state
  const [newAtletNama, setNewAtletNama] = useState('');
  const [newAtletDaerah, setNewAtletDaerah] = useState('Banda Aceh');
  const [newAtletCabor, setNewAtletCabor] = useState('');
  const [newAtletJenisKelamin, setNewAtletJenisKelamin] = useState('Laki-laki');
  const [newAtletNik, setNewAtletNik] = useState('');
  const [newAtletTempatLahir, setNewAtletTempatLahir] = useState('');
  const [newAtletTanggalLahir, setNewAtletTanggalLahir] = useState('');
  const [newAtletNoHp, setNewAtletNoHp] = useState('');
  const [newAtletBeratBadan, setNewAtletBeratBadan] = useState('');
  const [newAtletAlamat, setNewAtletAlamat] = useState('');
  const [newAtletFotoFile, setNewAtletFotoFile] = useState<File | null>(null);
  const [newAtletFotoPreview, setNewAtletFotoPreview] = useState('');
  const [newAtletFotoUrl, setNewAtletFotoUrl] = useState(''); // path foto existing (saat edit)

  const [newCaborNama, setNewCaborNama] = useState('');
  const [newCabangNama, setNewCabangNama] = useState('');
  // Nomor pertandingan (sub-kategori cabang olahraga, mis. Renang → "Renang 200 meter")
  const [selectedCabang, setSelectedCabang] = useState('Tanpa Nomor Pertandingan');
  // Daftar sementara cabang saat menambah cabor baru (belum punya id karena cabor belum dibuat)
  const [tempCabangNames, setTempCabangNames] = useState<string[]>([]);
  // Edit nama cabang yang sedang berlangsung (null = tidak ada yang diedit)
  const [editingCabangId, setEditingCabangId] = useState<number | string | null>(null);
  const [editingCabangNama, setEditingCabangNama] = useState('');

  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [showInputModal, setShowInputModal] = useState(false);
  const [showAtletModal, setShowAtletModal] = useState(false);
  const [showCaborModal, setShowCaborModal] = useState(false);

  // Loading state tombol simpan — mencegah double-submit & memberi umpan balik
  const [caborSaving, setCaborSaving] = useState(false);
  const [prestasiSaving, setPrestasiSaving] = useState(false);
  const [atletSaving, setAtletSaving] = useState(false);

  // Edit flow state — menyimpan record yang sedang diedit (null = mode tambah)
  const [editingPrestasi, setEditingPrestasi] = useState<Prestasi | null>(null);
  const [editingAtlet, setEditingAtlet] = useState<Atlet | null>(null);
  const [editingCabor, setEditingCabor] = useState<Cabor | null>(null);

  // Lihat (view) atlet — modal biodata + riwayat prestasi
  const [viewingAtlet, setViewingAtlet] = useState<Atlet | null>(null);
  const [closingViewingAtlet, setClosingViewingAtlet] = useState(false);
  const [viewingAtletPrestasi, setViewingAtletPrestasi] = useState<Prestasi[]>([]);
  const [viewingAtletLoading, setViewingAtletLoading] = useState(false);

  // Delete flow state (konfirmasi ganda + ketik frasa)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteImpact, setDeleteImpact] = useState<string[]>([]);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState<string | null>(null);

  // Penjaga race saat mengambil dampak cascade (sama pola dengan requestSeq)
  const deleteSeq = useRef(0);
  // Penjaga race saat membuka modal detail atlet & memuat riwayat prestasinya
  const viewAtletSeq = useRef(0);

  const [mounted, setMounted] = useState(false);

  // Pagination state — tabel hanya merender satu halaman (PAGE_SIZE rekor)
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // Pagination client-side untuk tabel manajemen Atlet & Cabor
  // (list penuh sudah dimuat untuk kebutuhan dropdown/filter, jadi cukup di-slice)
  const [atletPage, setAtletPage] = useState(1);
  const [caborPage, setCaborPage] = useState(1);

  // Filter tabel manajemen (client-side)
  const [atletSearch, setAtletSearch] = useState('');
  const [atletFilterCabor, setAtletFilterCabor] = useState('Semua Cabang Olahraga');
  const [atletFilterDaerah, setAtletFilterDaerah] = useState('Semua Daerah');
  const [caborSearch, setCaborSearch] = useState('');

  // Penjaga race condition: respons basi dari request lama diabaikan
  const requestSeq = useRef(0);

  // Turunkan parameter primitif agar loadPrestasi tidak ikut refetch saat caborList
  // baru selesai dimuat.
  const selectedCaborId =
    filterCabor !== 'Semua Cabang Olahraga'
      ? (caborList.find(c => c.nama_cabor === filterCabor)?.id ?? null)
      : null;
  const effectiveDaerahParam =
    filterDaerah === 'Semua Daerah' ? null : filterDaerah;

  const fetchCabor = () => fetch('/api/cabor').then(res => res.json()).then(data => {
    const arr = Array.isArray(data) ? data : data.data || [];
    // Urutkan sesuai abjad (nama cabor) — berlaku untuk tabel & semua dropdown cabor
    const sorted = [...arr].sort((a, b) => (a.nama_cabor || '').localeCompare(b.nama_cabor || '', 'id'));
    setCaborList(sorted);
    if (sorted.length > 0) setNewAtletCabor(sorted[0].nama_cabor);
  }).catch(console.error);

  const fetchAtlet = () => fetch('/api/atlet').then(res => res.json()).then(data => {
    const arr = Array.isArray(data) ? data : data.data || [];
    // Urutkan sesuai abjad (nama atlet) — berlaku untuk tabel manajemen & semua dropdown atlet
    const sorted = [...arr].sort((a, b) => (a.nama_atlet || '').localeCompare(b.nama_atlet || '', 'id'));
    setAtletList(sorted);
    if (sorted.length > 0) setSelectedAtletName(sorted[0].nama_atlet);
  }).catch(console.error);

  const fetchCabang = () => fetch('/api/cabang-cabor').then(res => res.json()).then(data => {
    const arr = Array.isArray(data) ? data : data.data || [];
    setCabangList(arr);
  }).catch(console.error);

  // Filter & pagination server-side: semua filter dikirim sebagai query params,
  // sehingga pencarian berlaku di seluruh dataset (bukan hanya halaman aktif).
  const loadPrestasi = useCallback(async () => {
    // Halaman Atlet/Cabor tidak menampilkan tabel prestasi → lewati fetch
    if (activeSection !== 'prestasi') return;
    const seq = ++requestSeq.current;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('pageSize', String(PAGE_SIZE));
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (selectedCaborId !== null) params.set('cabor_id', String(selectedCaborId));
    if (effectiveDaerahParam) params.set('kabupaten_kota', effectiveDaerahParam);

    setLoading(true);
    try {
      const res = await fetch(`/api/prestasi?${params.toString()}`);
      const data = await res.json();
      const body = data.data ?? data;
      if (seq !== requestSeq.current) return; // respons basi (race) — abaikan

      if (Array.isArray(body)) {
        setPrestasiList(body);
        setTotal(body.length);
      } else {
        const newTotal = body.pagination?.total ?? 0;
        const totalPages = body.pagination?.totalPages ?? 1;
        // Halaman melebihi jumlah halaman (mis. data berkurang dari sesi lain) → lompat ke terakhir
        if (newTotal > 0 && page > totalPages) {
          setPage(totalPages);
          return;
        }
        setPrestasiList(body.items ?? []);
        setTotal(newTotal);
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [page, searchQuery, selectedCaborId, effectiveDaerahParam, activeSection]);

  // Debounce pencarian (350ms) agar tidak refetch per ketukan tombol
  useEffect(() => {
    const timer = setTimeout(loadPrestasi, searchQuery ? 350 : 0);
    return () => clearTimeout(timer);
  }, [loadPrestasi, searchQuery]);

  useEffect(() => {
    setMounted(true);
    fetchCabor();
    fetchAtlet();
    fetchCabang();
  }, []);

  const handleSavePrestasi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prestasiSaving) return; // cegah double-submit
    const atlet = atletList.find(a => a.nama_atlet === selectedAtletName);
    if (!atlet) return alert('Silakan pilih atlet.');
    if (!event) return alert('Nama event harus diisi.');
    if (!tanggal) return alert('Tanggal kejuaraan harus diisi.');

    // Cabang olahraga atlet punya nomor pertandingan → wajib pilih salah satu
    const atletCaborHasCabang = cabangList.some(c => c.cabor_id === atlet.cabor_id);
    if (atletCaborHasCabang && (!selectedCabang || selectedCabang === 'Tanpa Nomor Pertandingan' || selectedCabang === CABANG_PLACEHOLDER)) {
      return alert('Cabang olahraga ini memiliki nomor pertandingan — silakan pilih nomor pertandingan.');
    }

    const payload = {
      atlet_id: atlet.id,
      event_kejuaraan: event,
      tanggal,
      tingkat_lomba: tingkat,
      mendali: medali,
      cabang_cabor_id: resolveCabangId()
    };

    setPrestasiSaving(true);
    try {
      const res = editingPrestasi
        ? await fetch(`/api/prestasi/${editingPrestasi.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
        : await fetch('/api/prestasi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      if (res.ok) {
        setEvent('');
        setEditingPrestasi(null);
        setShowInputModal(false);
        setShowSuccessAlert(true);
        setTimeout(() => setShowSuccessAlert(false), 4000);
        loadPrestasi();
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.message || 'Gagal menyimpan prestasi');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan');
    } finally {
      setPrestasiSaving(false);
    }
  };

  // Buka modal tambah prestasi (reset form + mode tambah)
  const openAddPrestasiModal = () => {
    setEditingPrestasi(null);
    setEvent('');
    setTanggal('');
    setTingkat('Daerah');
    setMedali('Emas');
    // Atlet default sudah terpilih — sinkronkan kewajiban cabang
    syncCabangAfterAtlet(selectedAtletName);
    setShowInputModal(true);
  };

  // Buka modal edit prestasi (form diisi data lama)
  const openEditPrestasi = (p: Prestasi) => {
    setEditingPrestasi(p);
    const details = getAtletDetails(p.atlet_id, p.atlet);
    setSelectedAtletName(details.nama);
    setEvent(p.event_kejuaraan);
    setTanggal((p.tanggal || '').slice(0, 10));
    setTingkat(p.tingkat_lomba);
    setMedali(p.mendali);
    if (p.cabang_cabor?.nama_cabang) {
      setSelectedCabang(p.cabang_cabor.nama_cabang);
    } else {
      syncCabangAfterAtlet(details.nama);
    }
    setShowInputModal(true);
  };

  // Sinkronkan pilihan nomor pertandingan setelah atlet (atau cabang olahraga) berubah:
  // punya nomor pertandingan → wajib pilih (placeholder); tanpa nomor pertandingan → "Tanpa Nomor Pertandingan"
  const syncCabangAfterAtlet = (atletNama: string) => {
    const a = atletList.find(x => x.nama_atlet === atletNama);
    const has = a ? cabangList.some(c => c.cabor_id === a.cabor_id) : false;
    setSelectedCabang(has ? CABANG_PLACEHOLDER : 'Tanpa Nomor Pertandingan');
  };

  // Cari id nomor pertandingan dari nama yang dipilih (mengikuti cabang olahraga atlet terpilih)
  const resolveCabangId = (): number | null => {
    if (!selectedCabang || selectedCabang === 'Tanpa Nomor Pertandingan' || selectedCabang === CABANG_PLACEHOLDER) return null;
    const atletObj = atletList.find(a => a.nama_atlet === selectedAtletName);
    if (!atletObj) return null;
    const cab = cabangList.find(c => c.nama_cabang === selectedCabang && c.cabor_id === atletObj.cabor_id);
    return cab?.id ?? null;
  };

  const handleSaveCabor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (caborSaving) return; // cegah double-submit
    if (!newCaborNama) return alert('Nama cabang olahraga harus diisi.');
    const namaCabor = newCaborNama.trim();
    const caborDup = caborList.find(c => c.nama_cabor.toLowerCase() === namaCabor.toLowerCase() && c.id !== editingCabor?.id);
    if (caborDup) return alert(`Cabang olahraga "${namaCabor}" sudah terdaftar.`);

    // Jaring pengaman: cabang yang masih tertulis di input ikut disimpan
    // (berlaku mode tambah & edit) — mencegah cabang hilang walau user lupa
    // klik "Tambah". Nama yang sudah ada (duplikat) tidak disertakan.
    const pendingNama = newCabangNama.trim();
    const isPendingDup = editingCabor
      ? cabangList.some(c => c.cabor_id === editingCabor.id && c.nama_cabang.toLowerCase() === pendingNama.toLowerCase())
      : tempCabangNames.some(n => n.toLowerCase() === pendingNama.toLowerCase());
    const cabangToSave = pendingNama && !isPendingDup
      ? [...tempCabangNames, pendingNama]
      : tempCabangNames;

    setCaborSaving(true);
    try {
      const res = editingCabor
        ? await fetch(`/api/cabor/${editingCabor.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nama_cabor: newCaborNama })
        })
        : await fetch('/api/cabor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nama_cabor: newCaborNama })
        });
      if (res.ok) {
        // Mode tambah: simpan cabang-cabang sementara ke cabor yang baru dibuat
        let caborId = editingCabor?.id;
        if (!editingCabor) {
          const created = await res.json().catch(() => ({}));
          caborId = created?.data?.id ?? created?.id;
        }
        if (caborId) {
          for (const nama of cabangToSave) {
            if (!nama.trim()) continue;
            try {
              await fetch(`/api/cabor/${caborId}/cabang`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nama_cabang: nama })
              });
            } catch (err) {
              console.error(err);
            }
          }
        }
        setTempCabangNames([]);
        setShowCaborModal(false);
        setNewCaborNama('');
        setNewCabangNama('');
        setEditingCabor(null);
        fetchCabor();
        fetchCabang();
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.message || 'Gagal menyimpan cabang olahraga');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan');
    } finally {
      setCaborSaving(false);
    }
  };

  // Buka modal tambah cabor (mode tambah + reset form)
  const openAddCaborModal = () => {
    setEditingCabor(null);
    setNewCaborNama('');
    setNewCabangNama('');
    setTempCabangNames([]);
    cancelEditCabang();
    setShowCaborModal(true);
  };

  // Buka modal edit cabor (form diisi nama lama)
  const openEditCabor = (c: Cabor) => {
    setEditingCabor(c);
    setNewCaborNama(c.nama_cabor);
    setNewCabangNama('');
    setTempCabangNames([]);
    cancelEditCabang();
    setShowCaborModal(true);
  };

  // Tambah nomor pertandingan ke daftar modal cabang olahraga (langsung simpan saat edit, tampung dulu saat tambah)
  const addCabangToCabor = async () => {
    const nama = newCabangNama.trim();
    if (!nama) return alert('Nama nomor pertandingan harus diisi.');
    if (editingCabor) {
      const cabDup = cabangList.find(c => c.cabor_id === editingCabor.id && c.nama_cabang.toLowerCase() === nama.toLowerCase());
      if (cabDup) return alert(`Nomor pertandingan "${nama}" sudah ada pada cabang olahraga ini.`);
      try {
        const res = await fetch(`/api/cabor/${editingCabor.id}/cabang`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nama_cabang: nama })
        });
        if (res.ok) {
          setNewCabangNama('');
          fetchCabang();
        } else {
          alert('Gagal menambah nomor pertandingan');
        }
      } catch (err) {
        console.error(err);
        alert('Terjadi kesalahan');
      }
    } else {
      const tmpDup = tempCabangNames.find(n => n.toLowerCase() === nama.toLowerCase());
      if (tmpDup) return alert(`Nomor pertandingan "${nama}" sudah ditambahkan.`);
      setTempCabangNames(prev => [...prev, nama]);
      setNewCabangNama('');
    }
  };

  // Mulai edit nama cabang (mode edit: id DB; mode tambah: id temp-N)
  const startEditCabang = (cab: { id: number | string; nama_cabang: string }) => {
    setEditingCabangId(cab.id);
    setEditingCabangNama(cab.nama_cabang);
  };

  const cancelEditCabang = () => {
    setEditingCabangId(null);
    setEditingCabangNama('');
  };

  // Simpan perubahan nama nomor pertandingan
  const saveEditCabang = async (cab: { id: number | string; nama_cabang: string }) => {
    const nama = editingCabangNama.trim();
    if (!nama) return alert('Nama nomor pertandingan harus diisi.');

    if (editingCabor && typeof cab.id === 'number') {
      const cabDup = cabangList.find(c => c.cabor_id === editingCabor.id && c.nama_cabang.toLowerCase() === nama.toLowerCase() && c.id !== cab.id);
      if (cabDup) return alert(`Nomor pertandingan "${nama}" sudah ada pada cabang olahraga ini.`);
      try {
        const res = await fetch(`/api/cabor/${editingCabor.id}/cabang/${cab.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nama_cabang: nama })
        });
        if (res.ok) {
          // Jika nomor pertandingan ini sedang terpilih di form prestasi, ikut perbarui nama terpilihnya
          if (selectedCabang === cab.nama_cabang) setSelectedCabang(nama);
          cancelEditCabang();
          fetchCabang();
        } else {
          const data = await res.json().catch(() => ({}));
          alert(data.message || 'Gagal mengubah nomor pertandingan');
        }
      } catch (err) {
        console.error(err);
        alert('Terjadi kesalahan');
      }
    } else {
      // Mode tambah: cukup ganti nama di daftar sementara
      setTempCabangNames(prev => prev.map(n => n === cab.nama_cabang ? nama : n));
      cancelEditCabang();
    }
  };

  // Hapus nomor pertandingan dari daftar (edit: langsung hapus; tambah: hapus dari daftar sementara)
  const removeCabang = async (cab: { id: number | string; nama_cabang: string }) => {
    if (editingCabor && typeof cab.id === 'number') {
      try {
        const res = await fetch(`/api/cabor/${editingCabor.id}/cabang/${cab.id}`, { method: 'DELETE' });
        if (res.ok) {
          if (selectedCabang === cab.nama_cabang) setSelectedCabang('Tanpa Nomor Pertandingan');
          fetchCabang();
          loadPrestasi(); // prestasi yang mereferensikan nomor pertandingan ini di-set null oleh DB
        } else {
          alert('Gagal menghapus nomor pertandingan');
        }
      } catch (err) {
        console.error(err);
        alert('Terjadi kesalahan');
      }
    } else {
      setTempCabangNames(prev => prev.filter(n => n !== cab.nama_cabang));
    }
  };

  const handleSaveAtlet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (atletSaving) return; // cegah double-submit
    if (!newAtletNama) return alert('Nama atlet harus diisi.');
    const selCabor = caborList.find(c => c.nama_cabor === newAtletCabor);
    if (!selCabor) return alert('Cabang olahraga invalid.');
    const namaAtlet = newAtletNama.trim();
    // Duplikat = nama + cabor + daerah semuanya sama (beda daerah → boleh)
    const atletDup = atletList.find(a =>
      a.nama_atlet.toLowerCase() === namaAtlet.toLowerCase() &&
      a.cabor_id === selCabor.id &&
      a.kabupaten_kota.toLowerCase() === newAtletDaerah.trim().toLowerCase() &&
      a.id !== editingAtlet?.id
    );
    if (atletDup) return alert(`Atlet "${namaAtlet}" sudah terdaftar pada cabang olahraga dan daerah yang sama.`);

    setAtletSaving(true);
    try {
      // Upload foto baru bila ada file yang dipilih (path disimpan ke kolom foto_url)
      let fotoUrl = editingAtlet?.foto_url || newAtletFotoUrl || '';
      if (newAtletFotoFile) {
        const fd = new FormData();
        fd.append('file', newAtletFotoFile);
        const upRes = await fetch('/api/atlet/upload', { method: 'POST', body: fd });
        const upData = await upRes.json().catch(() => ({}));
        if (!upRes.ok) {
          alert(upData.message || 'Gagal mengunggah foto');
          setAtletSaving(false);
          return;
        }
        fotoUrl = upData.data?.path || fotoUrl;
      }

      const payload = {
        nama_atlet: newAtletNama,
        kabupaten_kota: newAtletDaerah,
        cabor_id: selCabor.id,
        nik: newAtletNik.trim() || null,
        jenis_kelamin: newAtletJenisKelamin,
        tempat_lahir: newAtletTempatLahir.trim() || null,
        tanggal_lahir: newAtletTanggalLahir || null,
        no_hp: newAtletNoHp.trim() || null,
        berat_badan: newAtletBeratBadan ? Number(newAtletBeratBadan) : null,
        alamat_lengkap: newAtletAlamat.trim() || null,
        foto_url: fotoUrl || null
      };

      const res = editingAtlet
        ? await fetch(`/api/atlet/${editingAtlet.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
        : await fetch('/api/atlet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      if (res.ok) {
        setShowAtletModal(false);
        setNewAtletNama('');
        setEditingAtlet(null);
        await fetchAtlet();
        setSelectedAtletName(newAtletNama);
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.message || 'Gagal menyimpan atlet');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan');
    } finally {
      setAtletSaving(false);
    }
  };

  // Reset semua field form atlet (dipakai saat membuka modal tambah)
  const resetAtletForm = () => {
    setNewAtletNama('');
    setNewAtletDaerah('Banda Aceh');
    setNewAtletCabor('');
    setNewAtletJenisKelamin('Laki-laki');
    setNewAtletNik('');
    setNewAtletTempatLahir('');
    setNewAtletTanggalLahir('');
    setNewAtletNoHp('');
    setNewAtletBeratBadan('');
    setNewAtletAlamat('');
    setNewAtletFotoFile(null);
    setNewAtletFotoPreview('');
    setNewAtletFotoUrl('');
  };

  // Handler pemilihan file foto: validasi tipe/ukuran + buat preview
  const handleAtletFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const okTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!okTypes.includes(file.type)) {
      alert('Hanya file gambar JPG, PNG, atau WebP yang diperbolehkan.');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran foto maksimal 2MB.');
      e.target.value = '';
      return;
    }
    setNewAtletFotoFile(file);
    setNewAtletFotoPreview(URL.createObjectURL(file));
  };

  // Buka modal tambah atlet (mode tambah + reset form)
  const openAddAtletModal = () => {
    setEditingAtlet(null);
    resetAtletForm();
    setShowAtletModal(true);
  };

  // Buka modal edit atlet (form diisi data lama)
  const openEditAtlet = (a: Atlet) => {
    setEditingAtlet(a);
    setNewAtletNama(a.nama_atlet);
    setNewAtletDaerah(a.kabupaten_kota);
    const cn = caborList.find(c => c.id === a.cabor_id)?.nama_cabor;
    if (cn) setNewAtletCabor(cn);
    setNewAtletJenisKelamin(a.jenis_kelamin || 'Laki-laki');
    setNewAtletNik(a.nik || '');
    setNewAtletTempatLahir(a.tempat_lahir || '');
    setNewAtletTanggalLahir(a.tanggal_lahir || '');
    setNewAtletNoHp(a.no_hp || '');
    setNewAtletBeratBadan(a.berat_badan ? String(a.berat_badan) : '');
    setNewAtletAlamat(a.alamat_lengkap || '');
    setNewAtletFotoFile(null);
    setNewAtletFotoPreview('');
    setNewAtletFotoUrl(a.foto_url || '');
    setShowAtletModal(true);
  };

  // Buka modal lihat atlet — tampilkan biodata + riwayat prestasi (history)
  const openViewAtlet = async (a: Atlet) => {
    const seq = ++viewAtletSeq.current;
    setClosingViewingAtlet(false);
    setViewingAtlet(a);
    setViewingAtletPrestasi([]);
    setViewingAtletLoading(true);
    try {
      const res = await fetch(`/api/prestasi?atlet_id=${a.id}`);
      const data = await res.json();
      if (seq !== viewAtletSeq.current) return;
      const arr = Array.isArray(data.data) ? data.data : Array.isArray(data) ? data : [];
      // Urutkan tanggal terbaru dulu (riwayat menurun)
      arr.sort((x: Prestasi, y: Prestasi) => (y.tanggal || '').localeCompare(x.tanggal || ''));
      setViewingAtletPrestasi(arr);
    } catch (err) {
      console.error(err);
    } finally {
      if (seq === viewAtletSeq.current) setViewingAtletLoading(false);
    }
  };

  // Buka modal lihat atlet berdasarkan ID (dipakai saat klik baris di tabel Prestasi)
  const openViewAtletById = async (atletId: number, fallbackAtlet?: Atlet) => {
    const found = atletList.find(a => a.id === atletId);
    if (found) {
      openViewAtlet(found);
      return;
    }
    try {
      const res = await fetch(`/api/atlet/${atletId}`);
      const data = await res.json();
      const fetched: Atlet | null = data?.data ?? null;
      if (fetched) {
        openViewAtlet(fetched);
        return;
      }
    } catch (err) {
      console.error(err);
    }
    if (fallbackAtlet) {
      openViewAtlet({ ...fallbackAtlet, id: atletId });
    }
  };

  // Tutup modal lihat atlet dengan animasi halus
  const closeViewAtlet = () => {
    if (closingViewingAtlet) return;
    setClosingViewingAtlet(true);
    setTimeout(() => {
      setViewingAtlet(null);
      setClosingViewingAtlet(false);
    }, 180);
  };

  // Buka modal konfirmasi hapus. Untuk atlet/cabor, ambil dampak cascade
  // dari backend agar akurat (list frontend terpaginasi / tidak lengkap).
  const openDeleteModal = async (target: DeleteTarget) => {
    const seq = ++deleteSeq.current;
    setDeleteImpact([]);
    setDeleteTarget(target);
    try {
      if (target.entity === 'atlet') {
        const res = await fetch(`/api/atlet/${target.id}/dependencies`);
        const data = await res.json();
        if (seq !== deleteSeq.current) return; // klik baris lain — respons basi diabaikan
        const deps = data.data ?? {};
        if (deps.prestasi > 0) setDeleteImpact([`${deps.prestasi} prestasi milik atlet ini`]);
      } else if (target.entity === 'cabor') {
        const res = await fetch(`/api/cabor/${target.id}/dependencies`);
        const data = await res.json();
        if (seq !== deleteSeq.current) return; // klik baris lain — respons basi diabaikan
        const deps = data.data ?? {};
        const parts: string[] = [];
        if (deps.kepengurusan > 0) parts.push(`${deps.kepengurusan} SK kepengurusan`);
        if (deps.atlet > 0) parts.push(`${deps.atlet} atlet`);
        if (deps.prestasi > 0) parts.push(`${deps.prestasi} prestasi`);
        setDeleteImpact(parts);
      }
    } catch (err) {
      console.error('Gagal mengambil dampak cascade:', err);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/${deleteTarget.entity}/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmText: deleteTarget.phrase })
      });
      if (res.ok) {
        const entity = deleteTarget.entity;
        const nama = deleteTarget.name;
        setDeleteTarget(null);
        setDeleteSuccessMsg(`"${nama}" berhasil dihapus.`);
        setTimeout(() => setDeleteSuccessMsg(null), 4000);
        if (entity === 'prestasi') {
          loadPrestasi();
        } else if (entity === 'atlet') {
          fetchAtlet();
          loadPrestasi(); // prestasi atlet ikut terhapus (cascade)
        } else {
          fetchCabor();
          fetchAtlet();
          fetchCabang();
          loadPrestasi();
        }
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.message || 'Gagal menghapus data.');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan saat menghapus.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getAtletDetails = (atlet_id: number, atlet?: any) => {
    if (atlet) {
      const apiCabor: any = atlet.cabor;
      const extractedCaborName = apiCabor && typeof apiCabor === 'object' ? apiCabor.nama_cabor : apiCabor;
      const caborName = caborList.find(c => c.id === atlet.cabor_id)?.nama_cabor || extractedCaborName || 'Unknown';
      return { nama: atlet.nama_atlet || 'Unknown', daerah: atlet.kabupaten_kota || 'Unknown', caborName };
    }
    const a = atletList.find(a => a.id === atlet_id);
    if (!a) return { nama: 'Unknown', daerah: 'Unknown', caborName: 'Unknown' };
    const caborName = caborList.find(c => c.id === a.cabor_id)?.nama_cabor || 'Unknown';
    return { nama: a.nama_atlet, daerah: a.kabupaten_kota, caborName };
  };

  const caborOptions = caborList.map(c => c.nama_cabor);
  const atletOptions = atletList.map(a => a.nama_atlet);

  // Atlet terpilih di form prestasi → untuk memfilter cabang cabor milik cabornya
  const selAtletObj = atletList.find(a => a.nama_atlet === selectedAtletName);
  const cabangOptions = selAtletObj
    ? cabangList.filter(c => c.cabor_id === selAtletObj.cabor_id).map(c => c.nama_cabang)
    : [];

  // Nama cabor atlet terpilih & apakah cabor tersebut punya cabang
  const selCaborNama = selAtletObj
    ? caborList.find(c => c.id === selAtletObj.cabor_id)?.nama_cabor || ''
    : '';
  const caborHasCabang = selAtletObj
    ? cabangList.some(c => c.cabor_id === selAtletObj.cabor_id)
    : false;

  // Filter client-side tabel manajemen (search + dropdown)
  const filteredAtletList = atletList.filter(a => {
    const q = atletSearch.trim().toLowerCase();
    if (q && !a.nama_atlet.toLowerCase().includes(q)) return false;
    if (atletFilterCabor !== 'Semua Cabang Olahraga') {
      const c = caborList.find(x => x.nama_cabor === atletFilterCabor);
      if (!c || c.id !== a.cabor_id) return false;
    }
    if (atletFilterDaerah !== 'Semua Daerah' && a.kabupaten_kota !== atletFilterDaerah) return false;
    return true;
  });

  // Potongan halaman untuk tabel manajemen (client-side).
  // Safe page dihitung langsung (bukan via useEffect) agar tidak ada frame kosong
  // sesaat saat list menyusut (mis. user di halaman 5 lalu data terhapus hingga sisa 2 halaman).
  const atletMaxPage = Math.max(1, Math.ceil(filteredAtletList.length / PAGE_SIZE));
  const atletSafePage = Math.min(atletPage, atletMaxPage);
  const atletPageItems = filteredAtletList.slice((atletSafePage - 1) * PAGE_SIZE, atletSafePage * PAGE_SIZE);

  // Cabor diurutkan abjad saat fetch; filter search client-side (nama cabor)
  const filteredCaborList = caborList.filter(c => {
    const q = caborSearch.trim().toLowerCase();
    return !q || c.nama_cabor.toLowerCase().includes(q);
  });
  const caborMaxPage = Math.max(1, Math.ceil(filteredCaborList.length / PAGE_SIZE));
  const caborSafePage = Math.min(caborPage, caborMaxPage);
  const caborPageItems = filteredCaborList.slice((caborSafePage - 1) * PAGE_SIZE, caborSafePage * PAGE_SIZE);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Direktori Prestasi</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manajemen pencapaian atlet, data atlet, dan cabang olahraga secara terpusat.
        </p>

        {/* Tab — ganti card yang ditampilkan */}
        <div className="flex flex-wrap items-center gap-3 mt-3">
          {(['prestasi', 'atlet', 'cabor'] as const).map((t) => (
            <Button
              key={t}
              type="button"
              onClick={() => setActiveSection(t)}
              variant="outline"
              className={
                activeSection === t
                  ? 'min-w-28 px-4 bg-primary text-white border-primary hover:shadow-lg hover:shadow-primary/30 hover:scale-105'
                  : 'min-w-28 px-4 bg-white text-gray-600 border-gray-200 hover:bg-primary hover:text-white hover:border-primary hover:shadow-lg hover:shadow-primary/30 hover:scale-105'
              }
            >
              {t === 'prestasi' ? 'Prestasi' : t === 'atlet' ? 'Atlet' : 'Cabang Olahraga'}
            </Button>
          ))}
        </div>
      </div>

      {showSuccessAlert && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-xl flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-sm font-semibold">Prestasi berhasil disimpan!</span>
          </div>
          <button onClick={() => setShowSuccessAlert(false)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {deleteSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-xl flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-sm font-semibold">{deleteSuccessMsg}</span>
          </div>
          <button onClick={() => setDeleteSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Manajemen Prestasi */}
      {activeSection === 'prestasi' && (
        <Card className="rounded-2xl overflow-hidden py-0 flex flex-col min-h-[780px]">
          <div className="px-6 py-4 border-b border-gray-100 space-y-3 shrink-0">
            <div className="flex flex-col gap-3 items-start sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center space-x-3">
                <h2 className="text-lg font-bold text-gray-900">Database Prestasi Regional</h2>
                <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full">
                  {total} rekor
                </span>
              </div>
              <Button
                onClick={openAddPrestasiModal}
                className="w-full sm:w-auto hover:shadow-lg hover:shadow-primary/30 hover:scale-105"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Prestasi</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="relative w-full sm:w-auto sm:min-w-[240px] shrink-0">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Cari
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari atlet atau event..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
              </div>

              <div className="shrink-0">
                <FormSelect
                  label="Cabang Olahraga"
                  value={filterCabor}
                  options={['Semua Cabang Olahraga', ...caborOptions]}
                  onSelect={(v) => { setFilterCabor(v); setPage(1); }}
                />
              </div>

              <div className="shrink-0">
                <FormSelect
                  label="Daerah"
                  value={filterDaerah}
                  options={['Semua Daerah', ...MOCK_REGIONS.map(r => r.kabupaten_kota)]}
                  onSelect={(v) => { setFilterDaerah(v); setPage(1); }}
                />
              </div>
            </div>
          </div>

          {/* Table Content — scroll horizontal di layar kecil agar kolom tidak remuk */}
          <div className="flex-1 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-gray-200 text-gray-600 font-bold text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-6">Nama Atlet</th>
                  <th className="py-3.5 px-6">Daerah</th>
                  <th className="py-3.5 px-6">Cabang Olahraga</th>
                  <th className="py-3.5 px-6">Nomor Pertandingan</th>
                  <th className="py-3.5 px-6">Event</th>
                  <th className="py-3.5 px-6">Medali</th>
                  <th className="py-3.5 px-6 text-right">
                    <span style={{ transform: 'translateX(-13px)' }} className="inline-block">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {prestasiList.map((item) => {
                  const details = getAtletDetails(item.atlet_id, item.atlet);
                  let medalBadge = '';
                  if (item.mendali === 'Emas') {
                    medalBadge = 'text-amber-400';
                  } else if (item.mendali === 'Perak') {
                    medalBadge = 'text-slate-300';
                  } else if (item.mendali === 'Perunggu') {
                    medalBadge = 'text-orange-700';
                  } else {
                    medalBadge = 'text-gray-400';
                  }

                  return (
                    <tr
                      key={item.id}
                      onClick={() => openViewAtletById(item.atlet_id, item.atlet)}
                      title="Klik untuk melihat biodata & daftar prestasi atlet"
                      className="hover:bg-slate-50/80 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-6 font-bold text-gray-900 group-hover:text-[#b91c1c] transition-colors">{details.nama}</td>
                      <td className="py-3.5 px-6 text-gray-600 font-bold">{details.daerah}</td>
                      <td className="py-3.5 px-6 font-bold text-gray-800">{details.caborName}</td>
                      <td className="py-3.5 px-6 text-gray-600 font-bold">
                        {item.cabang_cabor?.nama_cabang || <span className="text-gray-300">-</span>}
                      </td>
                      <td className="py-3.5 px-6 text-gray-600 font-bold">
                        <span>{item.event_kejuaraan}</span>
                        <span className="text-xs text-gray-400 ml-1.5">({formatTanggal(item.tanggal)})</span>
                      </td>
                      <td className="py-3.5 px-6">
                        {['Emas', 'Perak', 'Perunggu'].includes(item.mendali) ? (
                          <span className="inline-flex items-center gap-1.5 font-bold text-gray-700">
                            <Medal className={`w-4 h-4 ${medalBadge}`} />
                            {item.mendali}
                          </span>
                        ) : (
                          <span className="text-gray-300">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditPrestasi(item)}
                            title="Edit prestasi"
                            className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal({
                              entity: 'prestasi',
                              id: item.id,
                              name: item.event_kejuaraan,
                              phrase: `hapus prestasi ${item.event_kejuaraan}`,
                              description: `Anda akan menghapus prestasi "${item.event_kejuaraan}" milik ${details.nama} (${formatTanggal(item.tanggal)}).`
                            })}
                            title="Hapus prestasi"
                            className="text-gray-400 hover:text-[#b91c1c] hover:bg-red-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {prestasiList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-gray-400 text-sm">
                      Tidak ada data atlet/prestasi yang cocok dengan pencarian filter Anda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
            total={total}
            pageSize={PAGE_SIZE}
            loading={loading}
            onPageChange={setPage}
          />
        </Card>
      )}

      {/* Manajemen Data Atlet */}
      {activeSection === 'atlet' && (
        <Card className="rounded-2xl overflow-hidden py-0">
          <div className="px-6 py-4 border-b border-gray-100 space-y-3">
            <div className="flex flex-col gap-3 items-start sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center space-x-3">
                <h2 className="text-lg font-bold text-gray-900">Manajemen Data Atlet</h2>
                <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full">
                  {atletList.length} atlet
                </span>
              </div>
              <Button
                onClick={openAddAtletModal}
                className="w-full sm:w-auto hover:shadow-lg hover:shadow-primary/30 hover:scale-105"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Atlet</span>
              </Button>
            </div>

            {/* Filter tabel atlet */}
            <div className="flex flex-wrap items-end gap-2 mt-3">
              <div className="relative w-full sm:w-auto sm:min-w-[220px]">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Cari Atlet
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama atlet..."
                    value={atletSearch}
                    onChange={(e) => { setAtletSearch(e.target.value); setAtletPage(1); }}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
              </div>
              <div className="shrink-0">
                <FormSelect
                  label="Cabang Olahraga"
                  value={atletFilterCabor}
                  options={['Semua Cabang Olahraga', ...caborOptions]}
                  onSelect={(v) => { setAtletFilterCabor(v); setAtletPage(1); }}
                />
              </div>
              <div className="shrink-0">
                <FormSelect
                  label="Daerah"
                  value={atletFilterDaerah}
                  options={['Semua Daerah', ...MOCK_REGIONS.map(r => r.kabupaten_kota)]}
                  onSelect={(v) => { setAtletFilterDaerah(v); setAtletPage(1); }}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left border-collapse">
              <thead className="bg-slate-50">
                <tr className="border-b border-gray-200 text-gray-600 font-bold text-xs uppercase tracking-wider">
                  <th className="py-2.5 px-6">Nama</th>
                  <th className="py-2.5 px-6">Daerah</th>
                  <th className="py-2.5 px-6">Cabang Olahraga</th>
                  <th className="py-2.5 px-6 text-right">
                    <span style={{ transform: 'translateX(-30px)' }} className="inline-block">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {atletPageItems.map((a) => {
                  const caborName = caborList.find(c => c.id === a.cabor_id)?.nama_cabor || 'Unknown';
                  return (
                    <tr
                      key={a.id}
                      onClick={() => openViewAtlet(a)}
                      title="Klik untuk melihat biodata & riwayat prestasi"
                      className="hover:bg-slate-50/80 transition cursor-pointer group"
                    >
                      <td className="py-3 px-6">
                        <div className="flex items-center gap-3">
                          <div className="shrink-0 w-9 h-9 rounded-full bg-slate-100 border border-gray-200 overflow-hidden flex items-center justify-center">
                            {a.foto_url ? (
                              <img
                                src={`/api/atlet/${a.id}/foto`}
                                alt={`Foto ${a.nama_atlet}`}
                                className="w-full h-full object-cover"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                            ) : (
                              <User className="w-4 h-4 text-gray-300" />
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-gray-900 group-hover:text-[#b91c1c] transition-colors">{a.nama_atlet}</p>
                            {a.jenis_kelamin && (
                              <p className="text-xs text-gray-400 font-medium">{a.jenis_kelamin}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-6 text-gray-600 font-bold">{a.kabupaten_kota}</td>
                      <td className="py-3 px-6 font-bold text-gray-800">{caborName}</td>
                      <td className="py-3 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openViewAtlet(a)}
                            title="Lihat biodata & riwayat prestasi"
                            className="text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditAtlet(a)}
                            title="Edit atlet"
                            className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal({
                              entity: 'atlet',
                              id: a.id,
                              name: a.nama_atlet,
                              phrase: `hapus atlet ${a.nama_atlet}`,
                              description: `Anda akan menghapus atlet "${a.nama_atlet}" (${a.kabupaten_kota}, ${caborName}) beserta seluruh prestasinya.`
                            })}
                            title="Hapus atlet (cascade ke prestasi)"
                            className="text-gray-400 hover:text-[#b91c1c] hover:bg-red-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {atletPageItems.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center py-8 text-gray-400 text-sm">
                      {atletList.length === 0 ? 'Belum ada data atlet.' : 'Tidak ada data atlet yang cocok dengan filter.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={atletSafePage}
            totalPages={atletMaxPage}
            total={filteredAtletList.length}
            pageSize={PAGE_SIZE}
            noun="atlet"
            onPageChange={setAtletPage}
          />
        </Card>
      )}

      {/* Manajemen Data Cabor */}
      {activeSection === 'cabor' && (
        <Card className="rounded-2xl overflow-hidden py-0">
          <div className="px-6 py-4 border-b border-gray-100 space-y-3">
            <div className="flex flex-col gap-3 items-start sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center space-x-3">
                <h2 className="text-lg font-bold text-gray-900">Manajemen Data Cabang Olahraga</h2>
                <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full">
                  {caborList.length} cabang olahraga
                </span>
              </div>
              <Button
                onClick={openAddCaborModal}
                className="w-full sm:w-auto hover:shadow-lg hover:shadow-primary/30 hover:scale-105"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Cabang Olahraga</span>
              </Button>
            </div>

            {/* Search cabang olahraga — lebar tetap di kiri, tidak melebar penuh */}
            <div className="relative w-full sm:w-64">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Cari Cabang Olahraga
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama cabang olahraga..."
                  value={caborSearch}
                  onChange={(e) => { setCaborSearch(e.target.value); setCaborPage(1); }}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[340px] text-left border-collapse">
              <thead className="bg-slate-50">
                <tr className="border-b border-gray-200 text-gray-600 font-bold text-xs uppercase tracking-wider">
                  <th className="py-2.5 px-6">Nama Cabang Olahraga</th>
                  <th className="py-2.5 px-6 text-right">
                    <span style={{ transform: 'translateX(-12px)' }} className="inline-block">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {caborPageItems.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-6 font-bold text-gray-900">
                      {c.nama_cabor}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEditCabor(c)}
                          title="Edit cabang olahraga"
                          className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openDeleteModal({
                            entity: 'cabor',
                            id: c.id,
                            name: c.nama_cabor,
                            phrase: `hapus cabang olahraga ${c.nama_cabor}`,
                            description: `Anda akan menghapus cabang olahraga "${c.nama_cabor}". Seluruh atlet, prestasi, dan SK yang terkait akan ikut terhapus permanen.`
                          })}
                          title="Hapus cabang olahraga (cascade ke atlet, prestasi & SK)"
                          className="text-gray-400 hover:text-[#b91c1c] hover:bg-red-50 p-2 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {caborPageItems.length === 0 && (
                  <tr>
                    <td colSpan={2} className="text-center py-8 text-gray-400 text-sm">
                      {caborList.length === 0 ? 'Belum ada data cabang olahraga.' : 'Tidak ada data cabang olahraga yang cocok dengan pencarian.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={caborSafePage}
            totalPages={caborMaxPage}
            total={filteredCaborList.length}
            pageSize={PAGE_SIZE}
            noun="cabang olahraga"
            onPageChange={setCaborPage}
          />
        </Card>
      )}

      {/* Input Prestasi Modal */}
      {showInputModal && mounted && createPortal(
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl flex flex-col">
            <div className="bg-white text-gray-900 border-b border-gray-100 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <Trophy className="w-5 h-5 text-[#b91c1c]" />
                <h3 className="font-bold text-base">{editingPrestasi ? 'Edit Prestasi' : 'Input Prestasi Baru'}</h3>
              </div>
              <button
                onClick={() => { setShowInputModal(false); setEditingPrestasi(null); }}
                disabled={prestasiSaving}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePrestasi} className="p-6 space-y-6 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  {atletOptions.length > 0 ? (
                    <FormSelect
                      label="Pilih Atlet"
                      value={selectedAtletName}
                      options={atletOptions}
                      searchable
                      onSelect={(v) => { setSelectedAtletName(v); syncCabangAfterAtlet(v); }}
                    />
                  ) : (
                    <div className="text-sm text-gray-500 font-medium pb-2 border-b">
                      Belum ada data atlet. Silakan tambah atlet baru.
                    </div>
                  )}
                </div>

                {selAtletObj && (
                  <div className="md:col-span-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Dropdown Cabang Olahraga — menampilkan cabang olahraga dari atlet yang dipilih */}
                      <div>
                        <FormSelect
                          label="Cabang Olahraga"
                          value={selCaborNama}
                          options={selCaborNama ? [selCaborNama] : []}
                          onSelect={() => { }}
                        />
                      </div>
                      {/* Dropdown Nomor Pertandingan — hanya muncul jika cabang olahraga punya nomor pertandingan */}
                      {caborHasCabang ? (
                        <div>
                          <FormSelect
                            label="Nomor Pertandingan"
                            required
                            value={selectedCabang}
                            options={[CABANG_PLACEHOLDER, ...cabangOptions]}
                            onSelect={setSelectedCabang}
                          />
                        </div>
                      ) : (
                        <div className="flex items-end text-xs text-gray-400 font-medium pb-2.5">
                          Cabang olahraga ini belum memiliki nomor pertandingan.
                        </div>
                      )}
                    </div>

                  </div>
                )}

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Nama Event Kejuaraan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: PON XXI, PORA 2022"
                    value={event}
                    onChange={(e) => setEvent(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Tanggal Kejuaraan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>

                <div>
                  <FormSelect
                    label="Tingkat Kompetisi"
                    value={tingkat}
                    options={['Daerah', 'Nasional', 'Internasional']}
                    onSelect={setTingkat}
                  />
                </div>

                <div className="md:col-span-2">
                  <FormSelect
                    label="Jenis Medali"
                    value={medali}
                    options={['Emas', 'Perak', 'Perunggu', 'Tanpa Medali']}
                    onSelect={setMedali}
                  />
                </div>
              </div>
            </form>

            <div className="px-6 py-4 bg-slate-50 border-t border-gray-100 flex justify-end space-x-3 shrink-0">
              <Button
                type="button"
                variant="secondary"
                onClick={() => { setShowInputModal(false); setEditingPrestasi(null); }}
                disabled={prestasiSaving}
                className="hover:shadow-lg hover:shadow-black/10 hover:scale-105"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleSavePrestasi}
                disabled={prestasiSaving}
                className="hover:shadow-lg hover:shadow-primary/30 hover:scale-105"
              >
                {prestasiSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{prestasiSaving ? 'Menyimpan...' : editingPrestasi ? 'Simpan Perubahan' : 'Simpan Prestasi'}</span>
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Tambah Cabor Modal */}
      {showCaborModal && mounted && createPortal(
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col">
            <div className="bg-white text-gray-900 border-b border-gray-100 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <Plus className="w-5 h-5 text-[#b91c1c]" />
                <h3 className="font-bold text-base">{editingCabor ? 'Edit Cabang Olahraga' : 'Tambah Cabang Olahraga'}</h3>
              </div>
              <button
                onClick={() => { setShowCaborModal(false); setEditingCabor(null); }}
                disabled={caborSaving}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCabor} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Nama Cabang Olahraga <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Panahan"
                  value={newCaborNama}
                  onChange={(e) => setNewCaborNama(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                />
              </div>

              <div className="border-t border-gray-100 pt-4">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Nomor Pertandingan <span className="text-gray-400 font-medium normal-case">(opsional — bisa lebih dari satu)</span>
                </label>

                <div className="space-y-2 mb-3">
                  {(editingCabor
                    ? cabangList.filter(c => c.cabor_id === editingCabor.id)
                    : tempCabangNames.map((n, i) => ({ id: `temp-${i}`, cabor_id: 0, nama_cabang: n }))
                  ).map((cab) => (
                    <div key={cab.id} className="flex items-center justify-between bg-slate-50 border border-gray-200 rounded-xl px-3.5 py-2.5">
                      {editingCabangId === cab.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editingCabangNama}
                            onChange={(e) => setEditingCabangNama(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEditCabang(cab);
                              }
                            }}
                            autoFocus
                            className="flex-1 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-900 outline-none focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                          />
                          <button
                            type="button"
                            onClick={() => saveEditCabang(cab)}
                            title="Simpan nomor pertandingan"
                            className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <Button
                            type="button"
                            onClick={cancelEditCabang}
                            variant="ghost"
                            size="icon-sm"
                            title="Batal"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm font-medium text-gray-800">{cab.nama_cabang}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditCabang(cab)}
                              title="Edit nama nomor pertandingan"
                              className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCabang(cab)}
                              title="Hapus nomor pertandingan"
                              className="text-gray-400 hover:text-[#b91c1c] hover:bg-red-50 p-1.5 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                  {(editingCabor
                    ? cabangList.filter(c => c.cabor_id === editingCabor.id).length
                    : tempCabangNames.length
                  ) === 0 && (
                      <p className="text-xs text-gray-400">
                        {editingCabor ? 'Belum ada nomor pertandingan untuk cabang olahraga ini.' : 'Belum ada nomor pertandingan ditambahkan.'}
                      </p>
                    )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Contoh: Renang 200 meter"
                    value={newCabangNama}
                    onChange={(e) => setNewCabangNama(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault(); // tambah cabang, jangan submit cabor
                        addCabangToCabor();
                      }
                    }}
                    disabled={caborSaving}
                    className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01] disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={addCabangToCabor}
                    disabled={caborSaving}
                    className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs py-2.5 px-4 rounded-xl transition border border-gray-200 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah
                  </button>
                </div>
              </div>
            </form>

            <div className="px-6 py-4 bg-slate-50 border-t border-gray-100 flex justify-end space-x-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => { setShowCaborModal(false); setEditingCabor(null); }}
                disabled={caborSaving}
                className="hover:shadow-lg hover:shadow-black/10 hover:scale-105"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleSaveCabor}
                disabled={caborSaving}
                className="hover:shadow-lg hover:shadow-primary/30 hover:scale-105"
              >
                {caborSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{caborSaving ? 'Menyimpan...' : editingCabor ? 'Simpan Perubahan' : 'Simpan Cabang Olahraga'}</span>
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Tambah Atlet Modal */}
      {showAtletModal && mounted && createPortal(
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="bg-white text-gray-900 border-b border-gray-100 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <UserPlus className="w-5 h-5 text-[#b91c1c]" />
                <h3 className="font-bold text-base">{editingAtlet ? 'Edit Data Atlet' : 'Registrasi Atlet Baru'}</h3>
              </div>
              <button
                onClick={() => { setShowAtletModal(false); setEditingAtlet(null); }}
                disabled={atletSaving}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1 rounded-lg transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAtlet} className="p-6 space-y-5 overflow-y-auto">
              {/* Foto atlet */}
              <div className="flex items-center gap-4">
                <div className="shrink-0 w-20 h-20 rounded-2xl bg-slate-100 border border-gray-200 overflow-hidden flex items-center justify-center">
                  {newAtletFotoPreview ? (
                    <img src={newAtletFotoPreview} alt="Preview foto" className="w-full h-full object-cover" />
                  ) : newAtletFotoUrl ? (
                    <img
                      src={`/api/atlet/${editingAtlet?.id}/foto`}
                      alt="Foto atlet"
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ) : (
                    <User className="w-8 h-8 text-gray-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Foto Atlet</label>
                  <label className="inline-flex items-center gap-2 cursor-pointer bg-slate-50 border border-gray-200 hover:bg-slate-100 text-gray-700 font-bold text-xs py-2 px-4 rounded-xl transition">
                    <Camera className="w-4 h-4" />
                    {newAtletFotoFile ? 'Ganti Foto' : newAtletFotoUrl ? 'Ganti Foto' : 'Pilih Foto'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleAtletFotoChange}
                    />
                  </label>
                  {newAtletFotoFile && (
                    <button
                      type="button"
                      onClick={() => { setNewAtletFotoFile(null); setNewAtletFotoPreview(''); }}
                      className="block mt-1.5 text-xs font-semibold text-[#b91c1c] hover:underline"
                    >
                      Hapus foto baru
                    </button>
                  )}
                  <p className="text-xs text-gray-400 mt-1.5">JPG, PNG, atau WebP · maks 2MB</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Masukkan nama atlet"
                  value={newAtletNama}
                  onChange={(e) => setNewAtletNama(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FormSelect
                    label="Jenis Kelamin"
                    value={newAtletJenisKelamin}
                    options={['Laki-laki', 'Perempuan']}
                    onSelect={setNewAtletJenisKelamin}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">NIK</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={16}
                    placeholder="16 digit NIK"
                    value={newAtletNik}
                    onChange={(e) => setNewAtletNik(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Tempat Lahir</label>
                  <input
                    type="text"
                    placeholder="Contoh: Banda Aceh"
                    value={newAtletTempatLahir}
                    onChange={(e) => setNewAtletTempatLahir(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={newAtletTanggalLahir}
                    max={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setNewAtletTanggalLahir(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">No. HP</label>
                  <input
                    type="tel"
                    placeholder="Contoh: 081234567890"
                    value={newAtletNoHp}
                    onChange={(e) => setNewAtletNoHp(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Berat Badan (kg)</label>
                  <input
                    type="number"
                    min="1"
                    max="300"
                    step="0.1"
                    placeholder="Contoh: 60.5"
                    value={newAtletBeratBadan}
                    onChange={(e) => setNewAtletBeratBadan(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01]"
                  />
                </div>
              </div>

              <div>
                <FormSelect
                  label="Cabang Olahraga"
                  value={newAtletCabor}
                  options={caborOptions}
                  onSelect={setNewAtletCabor}
                />
              </div>

              <div>
                <FormSelect
                  label="Asal Kabupaten / Kota"
                  value={newAtletDaerah}
                  options={MOCK_REGIONS.map(r => r.kabupaten_kota)}
                  onSelect={setNewAtletDaerah}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Alamat Lengkap</label>
                <textarea
                  rows={2}
                  placeholder="Desa, kecamatan, jalan, dsb."
                  value={newAtletAlamat}
                  onChange={(e) => setNewAtletAlamat(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:bg-white focus:border-[#b91c1c] transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-[1.01] focus:shadow-lg focus:shadow-black/10 focus:scale-[1.01] resize-none"
                />
              </div>
            </form>

            <div className="px-6 py-4 bg-slate-50 border-t border-gray-100 flex justify-end space-x-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => { setShowAtletModal(false); setEditingAtlet(null); }}
                disabled={atletSaving}
                className="hover:shadow-lg hover:shadow-black/10 hover:scale-105"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleSaveAtlet}
                disabled={atletSaving}
                className="hover:shadow-lg hover:shadow-primary/30 hover:scale-105"
              >
                {atletSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{atletSaving ? 'Menyimpan...' : editingAtlet ? 'Simpan Perubahan' : 'Daftarkan Atlet'}</span>
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Lihat Detail Atlet Modal — biodata + riwayat prestasi (desain kartu profil) */}
      {viewingAtlet && mounted && createPortal(
        <div
          onClick={closeViewAtlet}
          className={`fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 ${
            closingViewingAtlet ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`bg-white rounded-[28px] max-w-6xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl will-change-transform ${
              closingViewingAtlet ? 'animate-modal-zoom-exit' : 'animate-modal-zoom-out'
            }`}
          >
            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-modal">
            {/* Cover gradasi halus — tombol tutup di dalamnya agar ikut ter-scroll */}
            <div
              className="relative h-32 sm:h-40"
              style={{
                background:
                  'radial-gradient(circle at 78% 25%, rgba(218,224,232,.8), transparent 25%), radial-gradient(circle at 25% 45%, rgba(238,241,244,.95), transparent 35%), linear-gradient(180deg, #f5f6f7 0%, #ffffff 100%)',
              }}
            >
              <button
                onClick={closeViewAtlet}
                className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-white transition-all duration-300 ease-out hover:shadow-lg hover:shadow-black/10 hover:scale-105"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profil — avatar menimpa cover */}
            <div className="px-6 sm:px-9 -mt-12 relative">
              <div className="relative w-24 h-24 rounded-full border-4 border-white shadow-lg overflow-hidden bg-gradient-to-br from-gray-800 to-gray-500 flex items-center justify-center text-white text-2xl font-extrabold tracking-tight shrink-0">
                <span>{(viewingAtlet.nama_atlet.match(/\b\w/g) || []).slice(0, 2).join('').toUpperCase()}</span>
                {viewingAtlet.foto_url && (
                  <img
                    src={`/api/atlet/${viewingAtlet.id}/foto`}
                    alt={`Foto ${viewingAtlet.nama_atlet}`}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
              </div>

              <h3 className="mt-3 text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">{viewingAtlet.nama_atlet}</h3>
              <p className="text-sm text-gray-500 mt-1">{viewingAtlet.no_hp || '-'}</p>
            </div>

            {/* Bawah modal: informasi (kiri) + history (kanan, selalu terbuka) */}
            <div className="px-6 sm:px-9 mt-6 pb-8 flex flex-col lg:flex-row gap-5 lg:items-stretch">
              {/* Kolom kiri — informasi atlet */}
              <div className="flex-1 min-w-0 w-full">
                <h4 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider mb-3">Informasi Atlet</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { label: 'Jenis Kelamin', value: viewingAtlet.jenis_kelamin || '-' },
                    { label: 'Berat Badan', value: viewingAtlet.berat_badan ? `${viewingAtlet.berat_badan} kg` : '-' },
                    {
                      label: 'Tempat Tanggal Lahir',
                      value: [viewingAtlet.tempat_lahir, viewingAtlet.tanggal_lahir ? formatTanggal(viewingAtlet.tanggal_lahir) : null]
                        .filter(Boolean)
                        .join(', ') || '-',
                    },
                    { label: 'Cabang Olahraga', value: caborList.find(c => c.id === viewingAtlet.cabor_id)?.nama_cabor || 'Unknown' },
                    { label: 'Daerah', value: viewingAtlet.kabupaten_kota || '-' },
                    { label: 'NIK', value: viewingAtlet.nik || '-' },
                    { label: 'No. HP', value: viewingAtlet.no_hp || '-' },
                    { label: 'Alamat Lengkap', value: viewingAtlet.alamat_lengkap || '-' },
                  ].map((f) => (
                    <div key={f.label} className="bg-slate-50 border border-gray-200 rounded-xl p-4 min-w-0">
                      <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">{f.label}</div>
                      <div className="font-extrabold text-gray-900 break-words">{f.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Kolom kanan — history kejuaraan (tanpa container) */}
              <div className="w-full lg:w-80 shrink-0 min-w-0">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">History Kejuaraan</h4>
                  <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-bold">
                    {viewingAtletPrestasi.length} Rekor
                  </span>
                </div>

                <div className="max-h-[50vh] lg:max-h-[60vh] overflow-y-auto scrollbar-hide pr-0.5">
                  {viewingAtletLoading ? (
                    <div className="flex items-center justify-center py-10 text-gray-400 text-sm">
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Memuat riwayat...
                    </div>
                  ) : viewingAtletPrestasi.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 text-sm bg-slate-50 rounded-xl border border-dashed border-gray-200">
                      Belum ada prestasi untuk atlet ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {viewingAtletPrestasi.map((p) => {
                        let medalBadge = 'bg-gray-100 text-gray-600 border-gray-200';
                        if (p.mendali === 'Emas') {
                          medalBadge = 'bg-amber-50 text-amber-700 border-amber-300';
                        } else if (p.mendali === 'Perak') {
                          medalBadge = 'bg-slate-100 text-slate-700 border-slate-300';
                        } else if (p.mendali === 'Perunggu') {
                          medalBadge = 'bg-orange-50 text-orange-800 border-orange-300';
                        }
                        return (
                          <div key={p.id} className="flex items-center justify-between gap-3 bg-slate-50 border border-gray-200 rounded-xl p-4 min-w-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 shrink-0 rounded-lg bg-white border border-gray-100 flex items-center justify-center text-amber-700">
                                <Trophy className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-gray-900 truncate">{p.event_kejuaraan}</p>
                                <p className="text-xs text-gray-500 mt-0.5 truncate">
                                  {p.tingkat_lomba} • {formatTanggal(p.tanggal)}
                                  {p.cabang_cabor?.nama_cabang ? ` • ${p.cabang_cabor.nama_cabang}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-extrabold border uppercase tracking-wide ${medalBadge}`}>
                              {p.mendali}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Confirm Delete Modal (konfirmasi ganda + ketik frasa) */}
      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={deleteTarget
          ? `Hapus ${deleteTarget.entity === 'prestasi' ? 'Prestasi' : deleteTarget.entity === 'atlet' ? 'Atlet' : 'Cabang Olahraga'}`
          : ''}
        description={deleteTarget?.description ?? ''}
        impact={deleteImpact}
        confirmPhrase={deleteTarget?.phrase ?? ''}
        loading={deleteLoading}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
