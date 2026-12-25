#!/usr/bin/env python3
"""Minimal 4-byte APK zip aligner (equivalent to zipalign -p -f 4 for APKs without native .so libs)."""

import struct
import sys
import zipfile

LOCAL_HEADER_SIG = 0x04034B50
CD_HEADER_SIG = 0x02014B50
EOCD_SIG = 0x06054B50


def align_apk(src_path, dst_path, alignment=4):
    with zipfile.ZipFile(src_path, "r") as zin:
        infos = zin.infolist()
        entries = [(info, zin.read(info.filename)) for info in infos]

    with open(dst_path, "wb") as out:
        cd_records = []
        for info, data in entries:
            fname = info.filename.encode("utf-8")
            compress_type = info.compress_type
            # Keep resources.arsc uncompressed and aligned to 4 bytes
            if info.filename == "resources.arsc":
                compress_type = zipfile.ZIP_STORED

            if compress_type == zipfile.ZIP_STORED:
                payload = data
            else:
                import zlib
                comp = zlib.compressobj(6, zlib.DEFLATED, -15)
                payload = comp.compress(data) + comp.flush()

            crc = info.CRC
            if compress_type != info.compress_type:
                import zlib
                crc = zlib.crc32(data) & 0xFFFFFFFF

            offset = out.tell()
            extra = bytearray()
            base_header_len = 30 + len(fname)

            if compress_type == zipfile.ZIP_STORED:
                pad_align = 16384 if info.filename.endswith(".so") else alignment
                data_start = offset + base_header_len
                rem = data_start % pad_align
                if rem != 0:
                    pad_len = pad_align - rem
                    extra = b"\x00" * pad_len

            mod_time = (info.date_time[3] << 11) | (info.date_time[4] << 5) | (info.date_time[5] // 2)
            mod_date = ((info.date_time[0] - 1980) << 9) | (info.date_time[1] << 5) | info.date_time[2]
            flag_bits = info.flag_bits & ~0x0008  # clear data descriptor bit (sizes known upfront)
            flag_bits |= 0x0800 if any(b > 127 for b in fname) else 0

            local_hdr = struct.pack(
                "<IHHHHHIIIHH",
                LOCAL_HEADER_SIG,
                20,
                flag_bits,
                compress_type,
                mod_time,
                mod_date,
                crc,
                len(payload),
                len(data),
                len(fname),
                len(extra),
            )
            out.write(local_hdr)
            out.write(fname)
            out.write(extra)
            out.write(payload)

            cd_hdr = struct.pack(
                "<IHHHHHHIIIHHHHHII",
                CD_HEADER_SIG,
                20,
                20,
                flag_bits,
                compress_type,
                mod_time,
                mod_date,
                crc,
                len(payload),
                len(data),
                len(fname),
                0,
                0,
                0,
                info.internal_attr,
                info.external_attr,
                offset,
            )
            cd_records.append(cd_hdr + fname)

        cd_offset = out.tell()
        cd_blob = b"".join(cd_records)
        out.write(cd_blob)
        eocd = struct.pack(
            "<IHHHHIIH",
            EOCD_SIG,
            0,
            0,
            len(cd_records),
            len(cd_records),
            len(cd_blob),
            cd_offset,
            0,
        )
        out.write(eocd)


def main():
    if len(sys.argv) != 3:
        print(f"Usage: {sys.argv[0]} <input.apk> <output.apk>", file=sys.stderr)
        sys.exit(2)
    align_apk(sys.argv[1], sys.argv[2])
    print(f"Aligned {sys.argv[1]} -> {sys.argv[2]}")


if __name__ == "__main__":
    main()
