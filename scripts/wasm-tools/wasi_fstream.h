// libc++ for wasm32-wasi on Ubuntu is built without file streams. This supplies
// std::ifstream / std::ofstream over stdio so pret tools compile unchanged.
#pragma once
#include <cstdio>
#include <iosfwd>
#include <istream>
#include <ostream>
#include <streambuf>
#include <string>
#include <exception>
#include <stdexcept>
#include <cstdlib>
#include <type_traits>
// `throw x;` in the tools becomes wasm_fail(x): print what it says and exit with status 1.
template <class E> [[noreturn]] inline void wasm_fail(const E& e) {
  if constexpr (std::is_base_of_v<std::exception, E>) std::fprintf(stderr, "%s\n", e.what());
  else if constexpr (std::is_convertible_v<E, const char*>) std::fprintf(stderr, "%s\n", (const char*)e);
  else if constexpr (std::is_same_v<E, std::string>) std::fprintf(stderr, "%s\n", e.c_str());
  else std::fprintf(stderr, "error\n");
  std::exit(1);
}
namespace wasi_shim {
class filebuf : public std::streambuf {
  FILE* f = nullptr; char ib[4096]; char ob[4096];
public:
  bool open(const char* p, const char* m){ f = std::fopen(p, m); setg(ib, ib, ib); setp(ob, ob + sizeof ob); return f != nullptr; }
  bool is_open() const { return f != nullptr; }
  void close(){ if (f){ sync(); std::fclose(f); f = nullptr; } }
  ~filebuf(){ close(); }
protected:
  pos_type seekoff(off_type o, std::ios_base::seekdir d, std::ios_base::openmode) override {
    if (!f) return pos_type(off_type(-1));
    sync(); off_type cur = (off_type)std::ftell(f) - (egptr() - gptr());
    int w = d == std::ios_base::beg ? SEEK_SET : d == std::ios_base::end ? SEEK_END : SEEK_CUR;
    if (w == SEEK_CUR) { o += cur; w = SEEK_SET; }
    if (std::fseek(f, (long)o, w)) return pos_type(off_type(-1));
    setg(ib, ib, ib); return pos_type((off_type)std::ftell(f));
  }
  pos_type seekpos(pos_type p, std::ios_base::openmode m) override { return seekoff(off_type(p), std::ios_base::beg, m); }
  int_type underflow() override { if (!f) return traits_type::eof(); size_t n = std::fread(ib, 1, sizeof ib, f); if (!n) return traits_type::eof(); setg(ib, ib, ib + n); return traits_type::to_int_type(*gptr()); }
  int_type overflow(int_type c) override { if (sync() < 0) return traits_type::eof(); if (c != traits_type::eof()){ *pptr() = (char)c; pbump(1); } return traits_type::not_eof(c); }
  int sync() override { if (!f) return -1; size_t n = pptr() - pbase(); if (n && std::fwrite(pbase(), 1, n, f) != n) return -1; setp(ob, ob + sizeof ob); return 0; }
};
}
namespace std {
template<> class basic_ifstream<char, char_traits<char>> : public istream {
  wasi_shim::filebuf b;
public:
  basic_ifstream() : istream(&b) {}
  explicit basic_ifstream(const char* p, ios_base::openmode = ios_base::in) : istream(&b) { open(p); }
  explicit basic_ifstream(const string& p, ios_base::openmode m = ios_base::in) : basic_ifstream(p.c_str(), m) {}
  void open(const char* p, ios_base::openmode = ios_base::in){ if (!b.open(p, "rb")) setstate(ios_base::failbit); else clear(); }
  void open(const string& p, ios_base::openmode m = ios_base::in){ open(p.c_str(), m); }
  bool is_open() const { return b.is_open(); }
  void close(){ b.close(); }
  wasi_shim::filebuf* rdbuf() { return &b; }
};
template<> class basic_ofstream<char, char_traits<char>> : public ostream {
  wasi_shim::filebuf b;
public:
  basic_ofstream() : ostream(&b) {}
  explicit basic_ofstream(const char* p, ios_base::openmode m = ios_base::out) : ostream(&b) { open(p, m); }
  explicit basic_ofstream(const string& p, ios_base::openmode m = ios_base::out) : basic_ofstream(p.c_str(), m) {}
  void open(const char* p, ios_base::openmode m = ios_base::out){ if (!b.open(p, (m & ios_base::app) ? "ab" : "wb")) setstate(ios_base::failbit); else clear(); }
  void open(const string& p, ios_base::openmode m = ios_base::out){ open(p.c_str(), m); }
  bool is_open() const { return b.is_open(); }
  void close(){ flush(); b.close(); }
  ~basic_ofstream(){ flush(); }
};
}
