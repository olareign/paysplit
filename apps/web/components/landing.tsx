import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Landing page, Figma "Landing Page" 6239:53804 (1440 × 903). Auth modals (children) open over it,
 * matching frames 6239:53883 … 6239:54100.
 */
export function Landing({ children }: { children?: ReactNode }) {
  return (
    <div
      className="relative isolate flex min-h-dvh flex-col overflow-hidden"
      style={{
        backgroundImage: [
          "url(\"data:image/svg+xml;utf8,<svg viewBox='0 0 1440 903' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'><rect x='0' y='0' height='100%' width='100%' fill='url(%23grad)' opacity='0.3100000023841858'/><defs><radialGradient id='grad' gradientUnits='userSpaceOnUse' cx='0' cy='0' r='10' gradientTransform='matrix(53.28 0 0 -99.33 187.2 1038.4)'><stop stop-color='rgba(51,167,245,1)' offset='0'/><stop stop-color='rgba(51,167,245,0)' offset='1'/></radialGradient></defs></svg>\")",
          "url(\"data:image/svg+xml;utf8,<svg viewBox='0 0 1440 903' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'><rect x='0' y='0' height='100%' width='100%' fill='url(%23grad)' opacity='0.23000000417232513'/><defs><radialGradient id='grad' gradientUnits='userSpaceOnUse' cx='0' cy='0' r='10' gradientTransform='matrix(44.64 0 0 -95.718 964.8 1011.4)'><stop stop-color='rgba(51,167,245,1)' offset='0'/><stop stop-color='rgba(51,167,245,0.74902)' offset='0.45'/><stop stop-color='rgba(51,167,245,0)' offset='1'/></radialGradient></defs></svg>\")",
          'linear-gradient(90deg, rgb(0, 0, 0) 0%, rgb(18, 18, 18) 100%)',
        ].join(', '),
      }}
    >
      <header className="sticky top-0 z-[2] flex w-full items-center justify-between px-[50px] py-[21px]">
        <Link href="/" className="flex w-[240px] items-center gap-[9px]">
          <Image src="/figma/logo-white.svg" alt="" width={30} height={30} />
          <span className="text-[16px] font-medium text-white">Paysplit</span>
        </Link>
        <nav className="flex items-center gap-[40px] text-[16px] leading-[24px] text-[#faf9f6]">
          <span>About PaySplit</span>
          <span>Blog</span>
          <span>Contact</span>
        </nav>
        <div className="flex w-[240px] items-center justify-between">
          <Link href="/auth/sign-in" className="flex h-[60px] items-center gap-[8px] rounded-[12px] px-[16px] text-[14px] text-white">
            Login
            <Image src="/figma/arrow-right-white.svg" alt="" width={16} height={16} />
          </Link>
          <Link href="/auth/sign-up" className="flex h-[60px] items-center gap-[8px] rounded-[12px] bg-[#33a7f5] px-[16px] text-[13.846px] leading-[1.3] text-white">
            Get Started
            <Image src="/figma/arrow-right-white-2.svg" alt="" width={16} height={16} />
          </Link>
        </div>
      </header>

      <section className="relative z-[1] h-[801px] w-full shrink-0 overflow-clip">
        <div className="absolute left-[80px] top-[-155px] h-[1197.75px] w-[1597px] overflow-clip">
          <div className="absolute left-[190.31px] top-[324.19px] h-[612.982px] w-[1009.304px]">
            <Image src="/figma/macbook.png" alt="" fill priority sizes="1010px" className="pointer-events-none object-cover" />
          </div>
          <div className="absolute left-[534.19px] top-[335.9px] h-[560.281px] w-[651.044px]">
            <Image src="/figma/macbook-screen.png" alt="The PaySplit dashboard" fill priority sizes="652px" className="pointer-events-none object-cover" />
          </div>
          <div className="absolute left-0 top-[825.38px] h-[372.367px] w-[1597px]">
            <Image src="/figma/platform.png" alt="" fill sizes="1597px" className="pointer-events-none object-cover" />
          </div>
        </div>
        <div className="absolute bottom-[-416px] left-[calc(50%+260px)] top-[497px] w-[720px] -translate-x-1/2 rounded-[720px] bg-[rgba(18,18,18,0.8)] blur-[97.05px]" />
        <div className="absolute left-[56px] top-[170px] flex flex-col items-start gap-[33px]">
          <h1 className="w-[493px] font-[family-name:var(--font-arimo)] text-[70px] font-normal leading-[61px] text-white">
            We automate salary partitions that ignite financial clarity.
          </h1>
          <div className="flex w-[360px] items-start gap-[8px]">
            <StoreBadge icon="/figma/apple.svg" iconSize={28} store="App Store" className="w-[178px] px-[20px] py-[10px]" />
            <StoreBadge icon="/figma/google-play.svg" iconSize={24} store="Google play" className="w-[173px] p-[10px]" />
          </div>
        </div>
      </section>
      {children}
    </div>
  );
}

function StoreBadge({ icon, iconSize, store, className }: { icon: string; iconSize: number; store: string; className: string }) {
  return (
    <div className={`flex items-center justify-center gap-[6px] rounded-[20px] bg-[#121212] ${className}`}>
      <Image src={icon} alt="" width={iconSize} height={iconSize} />
      <div className="flex flex-col items-start font-[family-name:var(--font-poppins)]">
        <span className="w-[100px] text-[11px] leading-[1.3] text-[#b3b3b3]">Download on the</span>
        <span className="h-[24.49px] w-[100px] text-[16px] font-medium leading-[1.5] text-white">{store}</span>
      </div>
    </div>
  );
}
