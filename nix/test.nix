# VM test: the album is copied from a fake Immich and shown by the website, in both languages.
# Run with: nix build .#checks.x86_64-linux.vm
self: {
  name = "photography-portfolio";

  nodes.machine =
    { pkgs, ... }:
    {
      imports = [ self.nixosModules.default ];
      virtualisation.memorySize = 2048;

      services.photography-portfolio = {
        enable = true;
        immich.albumId = "album";
        immich.apiKeyFile = pkgs.writeText "key" "test-key";
        adminTokenFile = pkgs.writeText "token" "test-token";
      };

      systemd.services.fake-immich = {
        wantedBy = [ "multi-user.target" ];
        before = [ "photography-portfolio-server.service" ];
        serviceConfig.ExecStart = "${pkgs.python3}/bin/python3 ${./fake-immich.py} ${../web/public/me.jpg}";
      };
    };

  testScript = ''
    site = "http://127.0.0.1:8480"

    machine.wait_for_unit("photography-portfolio-server.service")
    machine.wait_for_unit("photography-portfolio-web.service")
    machine.wait_for_open_port(8480)
    machine.wait_for_file("/var/lib/photography-portfolio/cache.json")

    with subtest("the gallery shows the photo, in both languages"):
        machine.succeed(f"curl -sf {site}/ | grep photo-1.jpg")
        machine.succeed(f"curl -sf {site}/fr | grep 'Galerie photo'")
        machine.succeed(f"curl -sf {site}/img/photo-1.jpg -o /dev/null")

    with subtest("redirects use the public address, not the one it listens on"):
        machine.succeed(
            f"curl -s -o /dev/null -w '%{{redirect_url}}' -H 'Host: photo.example.org' "
            f"-H 'X-Forwarded-Proto: https' -H 'Accept-Language: fr' {site}/about "
            "| grep -x https://photo.example.org/fr/about"
        )

    with subtest("photos are resized, and kept"):
        machine.succeed(f"curl -sf '{site}/_next/image?url=%2Fimg%2Fphoto-1.jpg%3Fv%3D1&w=640&q=75' -o /dev/null")
        machine.wait_until_succeeds("find /var/cache/photography-portfolio/images -type f | grep .", timeout=30)

    with subtest("photos open in full resolution, without their metadata"):
        machine.succeed(f"curl -sf {site}/api/photos/photo-1.jpg?v=1 -o /tmp/full.jpg && test -s /tmp/full.jpg")
        machine.fail("grep -a secret /tmp/full.jpg")
        machine.fail(f"curl -sf {site}/api/photos/photo-2.jpg")

    with subtest("the site reaches the server, and the album can be refreshed"):
        machine.succeed(f"curl -sf {site}/api/cache | grep photo-1")
        machine.succeed("systemctl start photography-portfolio-refresh.service")
        machine.fail(f"curl -sf -X POST {site}/api/refresh")
  '';
}
