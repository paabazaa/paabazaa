'use client';

import { QrCode } from '@/components/QrCode';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface CertificateData {
  is_valid: boolean;
  certificate: {
    certificate_number: string;
    student_name: string;
  student_number?: string | null;
    course_title: string;
    instructor_name: string | null;
    issued_at: string;
    valid_until: string | null;
    status: string;
    verification_url: string;
  };
}

export default function CertificateVerificationPage() {
  const params = useParams();
  const certificateNumber = params.certificateNumber as string;
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCertificate = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/verify/${certificateNumber}`
        );
        const data = await res.json();
        if (data.success) {
          setCertificate(data.data);
        } else {
          setError(data.message || 'Certificate not found');
        }
      } catch {
        setError('Failed to verify certificate');
      } finally {
        setLoading(false);
      }
    };

    fetchCertificate();
  }, [certificateNumber]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full" />
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !certificate) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <Header />
        <main className="flex-1 flex items-center justify-center py-20">
          <div className="container mx-auto px-4 text-center">
            <Card className="max-w-md mx-auto p-8">
              <div className="mx-auto h-16 w-16 rounded-full bg-red-100 flex items-center justify-center text-red-600 mb-4 dark:bg-red-900/30 dark:text-red-400">
                <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <h2 className="heading-3 mb-2 text-slate-900 dark:text-slate-50">Certificate Not Found</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-6">
                {error || 'The certificate you are trying to verify does not exist or has been revoked.'}
              </p>
              <Button variant="outline" onClick={() => window.history.back()}>
                Go Back
              </Button>
            </Card>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { is_valid, certificate: cert } = certificate;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1 flex items-center justify-center py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl">
            {/* Verification Result */}
            <Card className="mb-8">
              <CardContent className="pt-6">
                <div className="text-center mb-6">
                  <div className={`mx-auto h-16 w-16 rounded-full flex items-center justify-center mb-4 ${is_valid ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                    {is_valid ? (
                      <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <h2 className={`heading-2 mb-2 ${is_valid ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                    {is_valid ? 'Certificate Verified' : 'Certificate Invalid'}
                  </h2>
                  <p className="text-slate-600 dark:text-slate-400">
                    {is_valid
                      ? 'This certificate has been successfully verified and is valid.'
                      : 'This certificate is not valid, has been revoked, or has expired.'}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Certificate Details */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Certificate Details</CardTitle>
                  <Badge variant={is_valid ? 'success' : 'danger'} size="sm">
                    {cert.status === 'active' ? 'Active' : cert.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Certificate Number</p>
                      <p className="font-mono font-medium text-slate-900 dark:text-slate-100">{cert.certificate_number}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Verification URL</p>
                      <p className="font-mono text-sm text-primary-600 dark:text-primary-400 truncate">{cert.verification_url}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Student Name</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{cert.student_name}</p>
                    </div>
                    {cert.student_number && (
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Student ID</p>
                        <p className="font-mono font-medium text-slate-900 dark:text-slate-100">{cert.student_number}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Course Title</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{cert.course_title}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Instructor</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{cert.instructor_name || 'LearnHub'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Issued Date</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{formatDate(cert.issued_at)}</p>
                    </div>
                    {cert.valid_until && (
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Valid Until</p>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{formatDate(cert.valid_until)}</p>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-4">
                    <Button variant="outline" className="flex-1" onClick={() => navigator.clipboard.writeText(cert.verification_url)}>
                      Copy Verification Link
                    </Button>
                    <Button variant="outline" className="flex-1" onClick={() => window.print()}>
                      Print Verification
                    </Button>
                  </div>

                  <div className="text-center text-sm text-slate-500 dark:text-slate-400">
                    <p>This verification can be independently confirmed at any time by visiting:</p>
                    <p className="font-mono text-primary-600 dark:text-primary-400 mt-1">{cert.verification_url}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Certificate Preview */}
            <Card className="mt-8 overflow-hidden">
              <CardHeader>
                <CardTitle>Certificate Preview</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="aspect-[4/3] bg-white rounded-xl p-8 border-4 border-primary-600 relative overflow-hidden">
                  <div className="absolute inset-4 border-2 border-primary-600" />
                  <div className="absolute inset-8 border border-primary-600/50" />

                  <div className="relative z-10 flex flex-col items-center justify-center h-full">
                    <div className="mb-6">
                      <svg className="mx-auto h-16 w-16 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>

                    <p className="text-2xl font-serif text-slate-700 dark:text-slate-300 mb-2">Certificate of Completion</p>
                    <p className="text-slate-500 dark:text-slate-400 mb-6">This certifies that</p>

                    <h3 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-4">{cert.student_name}</h3>

                    <p className="text-lg text-slate-700 dark:text-slate-300 mb-2">has successfully completed</p>
                    <h4 className="text-xl font-semibold text-primary-700 dark:text-primary-300 mb-6">{cert.course_title}</h4>

                    <div className={`grid ${cert.student_number ? 'grid-cols-3' : 'grid-cols-2'} gap-4 text-sm text-slate-600 dark:text-slate-400 mb-6`}>
                      <div>
                        <p>Issued:</p>
                        <p className="font-medium">{formatDate(cert.issued_at)}</p>
                      </div>
                      {cert.student_number && (
                        <div>
                          <p>Student ID:</p>
                          <p className="font-mono font-medium text-xs">{cert.student_number}</p>
                        </div>
                      )}
                      <div>
                        <p>Certificate ID:</p>
                        <p className="font-mono font-medium text-xs">{cert.certificate_number}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-8 pt-4 border-t border-slate-200 dark:border-slate-700">
                      <div className="text-center">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Authorized Signature</p>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{cert.instructor_name || 'LearnHub'}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Verification</p>
                        <p className="font-mono text-xs text-primary-600 dark:text-primary-400 truncate max-w-[120px]">{cert.verification_url}</p>
                      </div>
                    </div>
                  </div>

                  {/* Scan-to-verify QR code */}
                  <div className="absolute bottom-10 right-10 z-10 text-center">
                    <QrCode
                      value={`${typeof window !== 'undefined' ? window.location.origin : ''}/verify/${encodeURIComponent(cert.certificate_number)}`}
                      size={72}
                      label={`QR code to verify certificate ${cert.certificate_number}`}
                    />
                    <p className="mt-0.5 text-[10px] text-slate-500">Scan to verify</p>
                  </div>

                  {/* Decorative corners */}
                  <div className="absolute top-4 left-4 h-8 w-8 border-t-2 border-l-2 border-primary-600" />
                  <div className="absolute top-4 right-4 h-8 w-8 border-t-2 border-r-2 border-primary-600" />
                  <div className="absolute bottom-4 left-4 h-8 w-8 border-b-2 border-l-2 border-primary-600" />
                  <div className="absolute bottom-4 right-4 h-8 w-8 border-b-2 border-r-2 border-primary-600" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}