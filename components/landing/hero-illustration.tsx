export function HeroIllustration() {
  return (
    <div className="relative flex w-full items-center justify-center lg:justify-end">
      <div className="animate-robot-float relative w-full max-w-[740px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-illustration.png"
          alt="Friendly blue-and-white AI robot beside a laptop showing an OJT Daily Report, surrounded by floating feature cards for Generate Narrative with AI, Add Photos Easily, Use Your DOCX Template, and Export to DOCX & PDF"
          width={816}
          height={374}
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0%, black 6%, black 96%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 6%, black 94%, transparent 100%)",
            WebkitMaskComposite: "source-in",
            maskImage:
              "linear-gradient(to right, transparent 0%, black 6%, black 96%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 6%, black 94%, transparent 100%)",
            maskComposite: "intersect",
          }}
          className="h-auto w-full object-contain select-none"
        />
      </div>
    </div>
  );
}
