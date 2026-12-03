import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import {
  Assessment,
  HomeroomRecord,
  SchoolClass,
  SchoolSetting,
  Student,
  Subject,
} from '../../types/rapor';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { SchoolCrest } from '../brand/SchoolCrest';

interface RaporPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student | null;
  schoolClass?: SchoolClass;
  schoolSetting: SchoolSetting;
  subjects: Subject[];
  assessments: Assessment[];
  homeroomRecord?: HomeroomRecord;
}

export function RaporPreviewModal({
  open,
  onOpenChange,
  student,
  schoolClass,
  schoolSetting,
  subjects,
  assessments,
  homeroomRecord,
}: RaporPreviewModalProps) {
  const printContainerRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  if (!student) return null;

  const classSubjects = subjects
    .filter((s) => s.activeClassIds.includes(student.classId))
    .sort((a, b) => a.urutan - b.urutan);

  const studentAssessments = assessments.filter((a) => a.studentId === student.id);

  const handleDownloadPdf = async () => {
    if (!printContainerRef.current) return;
    setExporting(true);
    try {
      const sheets = Array.from(
        printContainerRef.current.querySelectorAll<HTMLElement>('.rapor-sheet')
      );
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      for (let i = 0; i < sheets.length; i++) {
        const canvas = await html2canvas(sheets[i], {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
        const w = canvas.width * ratio;
        const h = canvas.height * ratio;
        const x = (pageWidth - w) / 2;

        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', x, 0, w, h);
      }

      pdf.save(`Rapor_${student.nama.replace(/\s+/g, '_')}_${student.namaKelas}.pdf`);
      toast.success('File PDF Rapor berhasil diunduh.');
    } catch (error) {
      console.error(error);
      toast.error('Gagal mengekspor PDF. Gunakan tombol Cetak (Print) sebagai alternatif.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[95vw] p-0 overflow-hidden bg-slate-100">
        <div className="no-print bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 pr-14">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900">
              Pratinjau Rapor Peserta Didik — {student.nama}
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2.5">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Cetak (A4)
            </Button>
            <Button size="sm" onClick={handleDownloadPdf} disabled={exporting}>
              <Download className="h-4 w-4" />
              {exporting ? 'Membuat PDF...' : 'Unduh PDF'}
            </Button>
          </div>
        </div>

        <div
          ref={printContainerRef}
          className="print-only-container overflow-y-auto max-h-[80vh] p-6 space-y-6"
        >
          {/* HALAMAN 1: SAMPUL RAPOR */}
          <section className="rapor-sheet bg-white border border-slate-200 mx-auto w-[210mm] min-h-[296mm] p-[22mm] flex flex-col justify-between text-slate-900 shadow-sm">
            <div className="text-center space-y-6 pt-8">
              <div className="flex justify-center">
                <SchoolCrest className="h-28 w-28" />
              </div>
              <div className="space-y-2">
                <p className="font-serif text-xl font-bold tracking-wide uppercase">
                  RAPOR PESERTA DIDIK
                </p>
                <p className="font-serif text-lg font-semibold uppercase">
                  SEKOLAH DASAR (SD)
                </p>
                <p className="text-sm font-medium text-slate-600 uppercase tracking-widest pt-1">
                  KURIKULUM MERDEKA
                </p>
              </div>
            </div>

            <div className="space-y-6 max-w-md mx-auto w-full text-center">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  Nama Peserta Didik
                </p>
                <div className="border-2 border-slate-900 rounded-md py-3.5 px-4 font-serif text-lg font-bold uppercase">
                  {student.nama}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  NIS / NISN
                </p>
                <div className="border border-slate-800 rounded-md py-2.5 px-4 font-mono text-base font-semibold tabular-nums">
                  {student.nis} / {student.nisn}
                </div>
              </div>
            </div>

            <div className="text-center space-y-1.5 pb-6 font-serif">
              <p className="text-base font-bold uppercase">{schoolSetting.namaSekolah}</p>
              <p className="text-sm text-slate-700">{schoolSetting.alamat}</p>
              <p className="text-sm text-slate-700">
                {schoolSetting.kecamatan}, {schoolSetting.kota} — {schoolSetting.provinsi}
              </p>
              <p className="text-xs text-slate-500 pt-2">
                KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH REPUBLIK INDONESIA
              </p>
            </div>
          </section>

          {/* HALAMAN 2: IDENTITAS SEKOLAH & DATA DIRI PESERTA DIDIK */}
          <section className="rapor-sheet bg-white border border-slate-200 mx-auto w-[210mm] min-h-[296mm] p-[18mm] text-slate-900 shadow-sm space-y-8">
            <div className="text-center border-b-2 border-slate-900 pb-4">
              <h2 className="font-serif text-lg font-bold uppercase">
                IDENTITAS SEKOLAH &amp; PESERTA DIDIK
              </h2>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                A. Identitas Satuan Pendidikan
              </h3>
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {[
                    ['Nama Sekolah', schoolSetting.namaSekolah],
                    ['NPSN', schoolSetting.npsn],
                    ['Alamat Sekolah', schoolSetting.alamat],
                    ['Kelurahan / Kecamatan', `${schoolSetting.kelurahan} / ${schoolSetting.kecamatan}`],
                    ['Kota / Provinsi', `${schoolSetting.kota} / ${schoolSetting.provinsi}`],
                    ['Telepon / Email', `${schoolSetting.telepon} · ${schoolSetting.email}`],
                    ['Website', schoolSetting.website],
                  ].map(([label, value]) => (
                    <tr key={label} className="border-b border-slate-200">
                      <td className="py-2 w-48 text-slate-600 font-medium">{label}</td>
                      <td className="py-2 w-4 text-center">:</td>
                      <td className="py-2 font-medium text-slate-900">{value || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                B. Keterangan Tentang Diri Peserta Didik
              </h3>
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {[
                    ['Nama Lengkap', student.nama],
                    ['NIS / NISN', `${student.nis} / ${student.nisn}`],
                    ['Tempat, Tanggal Lahir', `${student.tempatLahir || '-'}, ${student.tanggalLahir || '-'}`],
                    ['Jenis Kelamin', student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'],
                    ['Agama', student.agama || 'Islam'],
                    ['Pendidikan Sebelumnya', student.pendidikanSebelumnya || '-'],
                    ['Alamat Peserta Didik', student.alamat || '-'],
                    ['Nama Ayah', student.namaAyah || '-'],
                    ['Nama Ibu', student.namaIbu || '-'],
                    ['Pekerjaan Ayah / Ibu', `${student.pekerjaanAyah || '-'} / ${student.pekerjaanIbu || '-'}`],
                    ['Alamat Orang Tua', student.alamatOrtu || student.alamat || '-'],
                    ['Nama Wali (Jika Ada)', student.namaWali || '-'],
                  ].map(([label, value]) => (
                    <tr key={label} className="border-b border-slate-200">
                      <td className="py-2 w-48 text-slate-600 font-medium">{label}</td>
                      <td className="py-2 w-4 text-center">:</td>
                      <td className="py-2 font-medium text-slate-900">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-8 flex justify-end text-xs">
              <div className="w-64 text-left space-y-16">
                <div>
                  <p>
                    {schoolSetting.tempatRapor}, {schoolSetting.tanggalRapor}
                  </p>
                  <p className="font-semibold">Kepala {schoolSetting.namaSekolah}</p>
                </div>
                <div>
                  <p className="font-bold underline">{schoolSetting.kepalaSekolah}</p>
                  <p className="font-mono text-[11px]">NIP. {schoolSetting.nipKepalaSekolah}</p>
                </div>
              </div>
            </div>
          </section>

          {/* HALAMAN 3: LAPORAN HASIL BELAJAR (NILAI & CAPAIAN KOMPETENSI) */}
          <section className="rapor-sheet bg-white border border-slate-200 mx-auto w-[210mm] min-h-[296mm] p-[16mm] text-slate-900 shadow-sm space-y-5">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h2 className="font-serif text-base font-bold uppercase">
                LAPORAN HASIL BELAJAR (RAPOR)
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-xs">
              <div className="flex">
                <span className="w-32 text-slate-600">Nama Peserta Didik</span>
                <span className="mr-2">:</span>
                <span className="font-semibold">{student.nama}</span>
              </div>
              <div className="flex">
                <span className="w-28 text-slate-600">Kelas / Fase</span>
                <span className="mr-2">:</span>
                <span className="font-semibold">
                  {student.namaKelas} / Fase {student.fase}
                </span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-600">NIS / NISN</span>
                <span className="mr-2">:</span>
                <span className="font-mono tabular-nums">
                  {student.nis} / {student.nisn}
                </span>
              </div>
              <div className="flex">
                <span className="w-28 text-slate-600">Semester</span>
                <span className="mr-2">:</span>
                <span>
                  {schoolSetting.semester === '1' ? '1 (Ganjil)' : '2 (Genap)'}
                </span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-600">Nama Sekolah</span>
                <span className="mr-2">:</span>
                <span>{schoolSetting.namaSekolah}</span>
              </div>
              <div className="flex">
                <span className="w-28 text-slate-600">Tahun Ajaran</span>
                <span className="mr-2">:</span>
                <span className="font-mono tabular-nums">{schoolSetting.tahunAjaran}</span>
              </div>
            </div>

            <table className="w-full border-collapse border border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-slate-900">
                  <th className="border border-slate-800 px-2 py-2 w-8 text-center">No</th>
                  <th className="border border-slate-800 px-3 py-2 w-44 text-left">Mata Pelajaran</th>
                  <th className="border border-slate-800 px-2 py-2 w-16 text-center">Nilai Akhir</th>
                  <th className="border border-slate-800 px-3 py-2 text-left">Capaian Kompetensi</th>
                </tr>
              </thead>
              <tbody>
                {classSubjects.map((sub, idx) => {
                  const a = studentAssessments.find((item) => item.subjectCode === sub.kode);
                  return (
                    <tr key={sub.id} className="align-top">
                      <td className="border border-slate-800 px-2 py-2 text-center font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-800 px-3 py-2 font-medium">
                        {sub.nama}
                      </td>
                      <td className="border border-slate-800 px-2 py-2 text-center font-mono font-semibold text-xs tabular-nums">
                        {a ? a.nilaiAkhir : '-'}
                      </td>
                      <td className="border border-slate-800 px-3 py-2 space-y-1.5 leading-snug">
                        {a?.deskripsiTertinggi ? (
                          <p>{a.deskripsiTertinggi}</p>
                        ) : (
                          <p className="text-slate-400 italic">Capaian belum diisi.</p>
                        )}
                        {a?.deskripsiPerluBimbingan && (
                          <p className="text-slate-700 border-t border-slate-200 pt-1">
                            {a.deskripsiPerluBimbingan}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* HALAMAN 4: EKSTRAKURIKULER, KEHADIRAN, CATATAN & TANDA TANGAN */}
          <section className="rapor-sheet bg-white border border-slate-200 mx-auto w-[210mm] min-h-[296mm] p-[18mm] text-slate-900 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              {/* Ekstrakurikuler */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  Ekstrakurikuler
                </h3>
                <table className="w-full border-collapse border border-slate-800 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-800 px-2 py-1.5 w-10 text-center">No</th>
                      <th className="border border-slate-800 px-3 py-1.5 w-52 text-left">
                        Kegiatan Ekstrakurikuler
                      </th>
                      <th className="border border-slate-800 px-3 py-1.5 w-28 text-center">
                        Predikat
                      </th>
                      <th className="border border-slate-800 px-3 py-1.5 text-left">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {homeroomRecord && homeroomRecord.ekstrakurikuler.length > 0 ? (
                      homeroomRecord.ekstrakurikuler.map((ek, idx) => (
                        <tr key={`${ek.nama}_${idx}`}>
                          <td className="border border-slate-800 px-2 py-1.5 text-center font-mono">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-800 px-3 py-1.5 font-medium">
                            {ek.nama}
                          </td>
                          <td className="border border-slate-800 px-3 py-1.5 text-center">
                            {ek.predikat}
                          </td>
                          <td className="border border-slate-800 px-3 py-1.5">{ek.keterangan}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="border border-slate-800 px-2 py-2 text-center">1</td>
                        <td className="border border-slate-800 px-3 py-2 text-slate-400">-</td>
                        <td className="border border-slate-800 px-3 py-2 text-center">-</td>
                        <td className="border border-slate-800 px-3 py-2">-</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Ketidakhadiran */}
              <div className="grid grid-cols-2 gap-6 items-start">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider">Ketidakhadiran</h3>
                  <table className="w-full border-collapse border border-slate-800 text-xs">
                    <tbody>
                      <tr>
                        <td className="border border-slate-800 px-3 py-1.5 w-36">Sakit</td>
                        <td className="border border-slate-800 px-3 py-1.5 font-mono tabular-nums">
                          {homeroomRecord?.sakit ?? 0} hari
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-800 px-3 py-1.5">Izin</td>
                        <td className="border border-slate-800 px-3 py-1.5 font-mono tabular-nums">
                          {homeroomRecord?.izin ?? 0} hari
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-800 px-3 py-1.5">Tanpa Keterangan</td>
                        <td className="border border-slate-800 px-3 py-1.5 font-mono tabular-nums">
                          {homeroomRecord?.alpha ?? 0} hari
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {schoolSetting.semester === '2' && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Keputusan Kenaikan Kelas
                    </h3>
                    <div className="border border-slate-800 p-3 text-xs min-h-[82px]">
                      <p className="font-medium">
                        {homeroomRecord?.keputusanNaikKelas ||
                          'Berdasarkan pencapaian kompetensi semester 1 dan 2, peserta didik dinyatakan NAIK KELAS.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Catatan Wali Kelas */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider">Catatan Wali Kelas</h3>
                <div className="border border-slate-800 p-3.5 text-xs leading-relaxed min-h-[72px]">
                  {homeroomRecord?.catatanWaliKelas ||
                    'Terus semangat dalam belajar, jaga akhlak mulia, dan pertahankan prestasi yang sudah diraih.'}
                </div>
              </div>

              {/* Tanggapan Orang Tua */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  Tanggapan Orang Tua / Wali
                </h3>
                <div className="border border-slate-800 p-3.5 min-h-[64px]" />
              </div>
            </div>

            {/* Tanda Tangan Resmi */}
            <div className="pt-8 space-y-10 text-xs">
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-16">
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-semibold">Orang Tua / Wali Peserta Didik</p>
                  </div>
                  <div className="w-56 border-b border-slate-800 pt-2" />
                </div>

                <div className="space-y-16 pl-12">
                  <div>
                    <p>
                      {schoolSetting.tempatRapor}, {schoolSetting.tanggalRapor}
                    </p>
                    <p className="font-semibold">Wali Kelas {student.namaKelas}</p>
                  </div>
                  <div>
                    <p className="font-bold underline">
                      {schoolClass?.waliKelasNama || 'Wali Kelas'}
                    </p>
                    <p className="font-mono text-[11px]">
                      NIP. {schoolClass?.waliKelasNip || '-'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-center pt-2">
                <div className="text-center space-y-16">
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-semibold">Kepala {schoolSetting.namaSekolah}</p>
                  </div>
                  <div>
                    <p className="font-bold underline">{schoolSetting.kepalaSekolah}</p>
                    <p className="font-mono text-[11px]">
                      NIP. {schoolSetting.nipKepalaSekolah}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
