# NixOS module for the photography portfolio. Used from sanctuary as:
#
#   inputs.photography-portfolio.url = "github:ShinysArc/photography-portfolio";
#   imports = [ inputs.photography-portfolio.nixosModules.default ];
#   services.photography-portfolio = {
#     enable = true;
#     immich = {
#       url = "http://127.0.0.1:2283";
#       albumId = "...";
#       apiKeyFile = config.sops.secrets."portfolio/immich_api_key".path;
#     };
#     adminTokenFile = config.sops.secrets."portfolio/admin_token".path;
#   };
#
# The reverse proxy (nginx vhost) is configured in sanctuary, not here.
self:
{
  config,
  lib,
  pkgs,
  ...
}:

let
  cfg = config.services.photography-portfolio;
  inherit (lib) mkOption mkEnableOption types;
  packages = self.packages.${pkgs.stdenv.hostPlatform.system};

  name = "photography-portfolio";
  photosDir = "/var/lib/${name}";
  apiBase = "http://127.0.0.1:${toString cfg.serverPort}";

  hardening = {
    User = name;
    Group = name;
    Restart = "on-failure";
    RestartSec = "5s";
    CapabilityBoundingSet = "";
    LockPersonality = true;
    NoNewPrivileges = true;
    PrivateDevices = true;
    PrivateTmp = true;
    ProtectClock = true;
    ProtectControlGroups = true;
    ProtectHome = true;
    ProtectHostname = true;
    ProtectKernelLogs = true;
    ProtectKernelModules = true;
    ProtectKernelTunables = true;
    ProtectProc = "invisible";
    ProtectSystem = "strict";
    RestrictAddressFamilies = [
      "AF_INET"
      "AF_INET6"
      "AF_UNIX"
      "AF_NETLINK" # Node lists the network interfaces at startup
    ];
    RestrictNamespaces = true;
    RestrictRealtime = true;
    RestrictSUIDSGID = true;
    SystemCallArchitectures = "native";
    SystemCallFilter = [
      "@system-service"
      "~@privileged"
      "@pkey" # used by Node's JavaScript engine
    ];
    SystemCallErrorNumber = "EPERM"; # refuse the call rather than kill the service
    UMask = "0077";
  };
in
{
  options.services.photography-portfolio = {
    enable = mkEnableOption "the photography portfolio";

    port = mkOption {
      type = types.port;
      default = 8480;
      description = "Port of the website, on 127.0.0.1. This is the one to put behind the reverse proxy.";
    };

    serverPort = mkOption {
      type = types.port;
      default = 8481;
      description = "Port of the Go server, on 127.0.0.1. The website forwards /api to it. Changing it rebuilds the website.";
    };

    immich = {
      url = mkOption {
        type = types.str;
        default = "http://127.0.0.1:2283";
        description = "Address of Immich, as seen from this machine.";
      };
      albumId = mkOption {
        type = types.str;
        description = "ID of the album to show: the last part of its address in Immich.";
      };
      apiKeyFile = mkOption {
        type = types.path;
        description = "File containing an Immich API key allowed to album.read, asset.read, asset.view and asset.download. The last one is for opening photos in full resolution, and for those whose preview is missing in Immich.";
      };
    };

    adminTokenFile = mkOption {
      type = types.path;
      description = "File containing the token that protects /api/refresh. Generate with: openssl rand -hex 32";
    };

    refreshInterval = mkOption {
      type = types.nullOr types.str;
      default = "15min";
      description = "How often to pick up changes made to the album. Null to do it only at startup.";
    };

    smtp = {
      host = mkOption {
        type = types.nullOr types.str;
        default = null;
        description = "Mail server for the contact form. Null turns sending off.";
      };
      port = mkOption {
        type = types.port;
        default = 587;
        description = "Port of the mail server: 587 for STARTTLS, 465 for TLS.";
      };
      user = mkOption {
        type = types.str;
        default = "";
        description = "Login for the mail server.";
      };
      passwordFile = mkOption {
        type = types.nullOr types.path;
        default = null;
        description = "File containing the password for the mail server.";
      };
      from = mkOption {
        type = types.str;
        default = "";
        example = "Portfolio <contact@example.org>";
        description = "Sender of the contact form's emails.";
      };
      to = mkOption {
        type = types.str;
        default = "";
        description = "Who receives the contact form's emails.";
      };
    };
  };

  config = lib.mkIf cfg.enable {
    assertions = [
      {
        assertion =
          cfg.smtp.host == null
          || (
            cfg.smtp.user != "" && cfg.smtp.passwordFile != null && cfg.smtp.from != "" && cfg.smtp.to != ""
          );
        message = "services.photography-portfolio: smtp.user, smtp.passwordFile, smtp.from and smtp.to are required when smtp.host is set.";
      }
    ];

    # Not DynamicUser: the website has to read the photos the server downloads.
    users.users.${name} = {
      isSystemUser = true;
      group = name;
    };
    users.groups.${name} = { };

    systemd.services."${name}-server" = {
      description = "Photography portfolio: album and contact form";
      wantedBy = [ "multi-user.target" ];
      after = [
        "network-online.target"
        "immich-server.service"
      ];
      wants = [ "network-online.target" ];

      environment = {
        LISTEN_HOST = "127.0.0.1";
        PORT = toString cfg.serverPort;
        DATA_DIR = photosDir;
        # Browsers reach it through the website, never directly.
        ALLOW_ORIGIN = "none";
        IMMICH_URL = lib.removeSuffix "/" cfg.immich.url;
        IMMICH_ALBUM_ID = cfg.immich.albumId;
        # systemd hands the secrets over with the right ownership, so the
        # sops-nix files can stay root-only.
        IMMICH_API_KEY_FILE = "%d/immich-api-key";
        ADMIN_TOKEN_FILE = "%d/admin-token";
      }
      // lib.optionalAttrs (cfg.smtp.host != null) {
        SMTP_HOST = cfg.smtp.host;
        SMTP_PORT = toString cfg.smtp.port;
        SMTP_USER = cfg.smtp.user;
        SMTP_PASS_FILE = "%d/smtp-password";
        CONTACT_FROM = cfg.smtp.from;
        CONTACT_TO = cfg.smtp.to;
      };

      serviceConfig = hardening // {
        ExecStart = lib.getExe packages.server;
        StateDirectory = name;
        StateDirectoryMode = "0750";
        MemoryDenyWriteExecute = true;
        LoadCredential = [
          "immich-api-key:${cfg.immich.apiKeyFile}"
          "admin-token:${cfg.adminTokenFile}"
        ]
        ++ lib.optional (cfg.smtp.host != null) "smtp-password:${cfg.smtp.passwordFile}";
      };
    };

    systemd.services."${name}-web" = {
      description = "Photography portfolio: website";
      wantedBy = [ "multi-user.target" ];
      after = [ "${name}-server.service" ];
      wants = [ "${name}-server.service" ];

      environment = {
        HOSTNAME = "127.0.0.1";
        PORT = toString cfg.port;
        PHOTOS_DIR = photosDir;
      };

      serviceConfig = hardening // {
        ExecStart = lib.getExe (packages.web.override { inherit apiBase; });
        CacheDirectory = name;
        CacheDirectoryMode = "0700";
      };
    };

    # Also covers Immich not being ready yet when the machine starts.
    systemd.services."${name}-refresh" = lib.mkIf (cfg.refreshInterval != null) {
      description = "Photography portfolio: pick up album changes";
      after = [ "${name}-server.service" ];
      requisite = [ "${name}-server.service" ];
      path = [ pkgs.curl ];
      # The header goes through stdin, to keep the token out of the process list.
      script = ''
        printf 'x-admin-token: %s' "$(cat "$CREDENTIALS_DIRECTORY/admin-token")" |
          curl -sS --fail-with-body --max-time 90 -X POST -H @- ${apiBase}/api/refresh
      '';
      serviceConfig = removeAttrs hardening [
        "Restart"
        "RestartSec"
      ]
      // {
        Type = "oneshot";
        LoadCredential = [ "admin-token:${cfg.adminTokenFile}" ];
      };
    };
    systemd.timers."${name}-refresh" = lib.mkIf (cfg.refreshInterval != null) {
      wantedBy = [ "timers.target" ];
      timerConfig = {
        OnBootSec = "2min";
        OnUnitActiveSec = cfg.refreshInterval;
      };
    };
  };
}
