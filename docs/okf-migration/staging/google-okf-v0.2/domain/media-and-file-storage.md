---
type: Resource Boundary
title: Media and File Storage
description: Current media upload, processing, delivery, ownership, and cleanup boundary for CMS files and Marketplace artifacts.
status: draft
sources:
  - id: source-media-routes
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/routes/media.rs
    title: Media route handlers
  - id: source-file-security
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/services/file_security.rs
    title: File validation and path safety
  - id: source-media-processing
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/services/media_processing.rs
    title: Image decoding and variant processing
  - id: source-cleanup
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/src/services/file_cleanup.rs
    title: Durable cleanup and stale publishing reconciliation
  - id: source-storage-migration
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/migrations/0030_security_phase_seven_file_storage.sql
    title: Media and artifact storage schema
  - id: source-storage-tests
    resource: https://github.com/sasanzare/ZinharCMS/blob/b68a4b8326b45fd4094e1f5c763af7de16933d63/backend/tests/security_phase7_files.rs
    title: File security regression tests
---

# Upload and ownership boundary

Media routes are mounted under the tenant-protected router, while public
delivery has a separate `/uploads/public/{*path}` route. Media rows and
variants carry organization ownership and are accessed through the tenant
connection/RLS boundary. Marketplace package artifacts use related but
separate Marketplace validation and storage services; this Concept does not
claim that package code is executed.

## Upload classes

| Class | Current implementation |
| --- | --- |
| Public image | Content detection accepts JPEG, PNG, or WebP input, decodes it under image limits, re-encodes it as WebP, and writes the original plus thumbnail, small, medium, and large variants. The database records checksums, dimensions, verification state, and public visibility. |
| Private document | Content detection accepts structurally checked PDF or UTF-8 plain text. The original is stored under a generated private key and is delivered through the authenticated media download route. No image variant set is created. |
| Marketplace package | Package validation and quarantine are owned by Marketplace services and routes. The media upload route does not treat Marketplace packages as a normal public image or private document. |

The upload path bounds multipart part count and metadata bytes, stages data under
quarantine, detects content instead of trusting only a client MIME value, and
records the current malware scanner outcome. The default repository scanner is
`NoopMalwareScanner`, so an unavailable scan is recorded as unavailable; no
external scanner is inferred.

## Storage and delivery

`UPLOAD_DIR` identifies the application storage root. Storage keys are generated
from the purpose, organization, media identifier, and safe extension. Secure
join helpers reject traversal and symlink components for writes, reads, and
cleanup. Public image processing writes generated WebP files; private files
remain application-authorized attachments.

The private download query requires the tenant organization, `restricted`
visibility, and `active` lifecycle. Its response is `private, no-store`, uses a
download disposition, rejects Range requests with `416`, and adds `nosniff` and
a sandboxed content-security policy. Public delivery requires `public`,
`verified`, and `active` media/variant state; the schema also limits public
media to raster MIME types. Public responses use long-lived immutable caching.

## Lifecycle and cleanup

New database rows begin in `publishing` and are activated after the filesystem
publish succeeds. A publish failure marks the record failed and enqueues cleanup
keys. A user delete marks media and variants `deletion_pending`; cleanup jobs
use bounded retry/failure states and tenant-scoped RLS. Stale publishing media
older than the service's 15-minute reconciliation threshold is marked failed
and queued for orphan cleanup. A scheduled worker or production cleanup owner
is not present in the repository; current reconciliation is request-triggered
or callable from the cleanup service.

The [storage security control](/security/storage-and-file-security.md) owns
cross-cutting validation and path-hardening detail. [Entity relationships](/database/entities-and-relationships.md)
owns the media/variant/cleanup relationships.

## Unresolved deployment facts

The repository establishes a local filesystem and a production-like upload
volume definition, not production durability, shared storage, CDN behavior,
retention, legal hold, residency, or scanner operations. NOC-02 and NOC-05
remain secondary decision dependencies and are intentionally not converted
into current storage policy.
