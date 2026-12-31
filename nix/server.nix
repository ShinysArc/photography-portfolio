# The Go server: downloads the album from Immich and sends the contact form.
{
  lib,
  buildGoModule,
}:

buildGoModule {
  pname = "photography-portfolio-server";
  version = "1.0.0";

  src = lib.fileset.toSource {
    root = ../server;
    fileset = lib.fileset.unions [
      ../server/go.mod
      ../server/go.sum
      ../server/cmd
      ../server/internal
    ];
  };

  # Update after changing go.mod or go.sum: set to lib.fakeHash, build, and copy
  # the "got:" hash from the error.
  vendorHash = "sha256-AF/+goz5QUEY9fphTmibLP1Ek5sl+XTliadYXJgOfGI=";

  env.CGO_ENABLED = "0";
  ldflags = [
    "-s"
    "-w"
  ];

  # cmd/server would be installed as plain "server".
  postInstall = ''
    mv $out/bin/server $out/bin/photography-portfolio-server
  '';

  meta = {
    description = "Immich cache and contact form for the photography portfolio";
    mainProgram = "photography-portfolio-server";
    platforms = lib.platforms.linux;
  };
}
