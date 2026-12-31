# The Next.js site, as a self-contained Node server.
{
  lib,
  stdenv,
  buildNpmPackage,
  nodejs_22,
  autoPatchelfHook,
  makeBinaryWrapper,
  # Where /api is sent. Next.js fixes it at build time.
  apiBase ? "http://127.0.0.1:8481",
  # Resized photos are written here. The site itself is read-only.
  cacheDir ? "/var/cache/photography-portfolio",
}:

buildNpmPackage {
  pname = "photography-portfolio-web";
  version = "1.0.0";

  src = lib.fileset.toSource {
    root = ../web;
    fileset = lib.fileset.unions [
      ../web/package.json
      ../web/package-lock.json
      ../web/next.config.mjs
      ../web/tsconfig.json
      ../web/tailwind.config.ts
      ../web/postcss.config.cjs
      ../web/middleware.ts
      ../web/app
      ../web/components
      ../web/data
      ../web/lib
      ../web/public
    ];
  };

  nodejs = nodejs_22;

  # Update after changing package-lock.json, same procedure as vendorHash in server.nix.
  npmDepsHash = "sha256-E/UufOnbBoSKVVNzR9eK5y2E40RNx29ZaPtgWVm6Ruk=";

  nativeBuildInputs = [
    autoPatchelfHook
    makeBinaryWrapper
  ];
  buildInputs = [ (lib.getLib stdenv.cc.cc) ]; # libstdc++, for sharp's prebuilt binaries

  env = {
    NEXT_PUBLIC_API_BASE = apiBase;
    NEXT_STANDALONE = "1";
    NEXT_TELEMETRY_DISABLED = "1";
  };

  installPhase = ''
    runHook preInstall

    app=$out/share/photography-portfolio
    mkdir -p $app
    cp -r .next/standalone/. $app
    cp -r public $app/public
    cp -r .next/static $app/.next/static

    # sharp also ships its musl build, which can't run here.
    rm -rf $app/node_modules/@img/*linuxmusl*

    rm -rf $app/.next/cache
    ln -s ${cacheDir} $app/.next/cache

    makeWrapper ${lib.getExe nodejs_22} $out/bin/photography-portfolio-web \
      --add-flags $app/server.js \
      --set-default NODE_ENV production \
      --set-default NEXT_TELEMETRY_DISABLED 1

    runHook postInstall
  '';

  meta = {
    description = "Photography portfolio website";
    mainProgram = "photography-portfolio-web";
    platforms = lib.platforms.linux;
  };
}
