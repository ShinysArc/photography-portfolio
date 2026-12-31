{
  description = "Photography portfolio: photos from Immich, shown by a Next.js site";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs =
    { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAllSystems (pkgs: rec {
        server = pkgs.callPackage ./nix/server.nix { };
        web = pkgs.callPackage ./nix/web.nix { };
        default = web;
      });

      nixosModules.default = import ./nix/module.nix self;

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = with pkgs; [
            go
            gopls
            nodejs_22
          ];
        };
      });

      checks = forAllSystems (pkgs: {
        inherit (self.packages.${pkgs.stdenv.hostPlatform.system}) server web;
        vm = pkgs.testers.runNixOSTest (import ./nix/test.nix self);
      });

      formatter = forAllSystems (pkgs: pkgs.nixfmt);
    };
}
