// One short-lived OAuth return channel. Only the browser on this machine can reach it.
#ifdef _WIN32
#include <winsock2.h>
#else
#include <arpa/inet.h>
#include <sys/select.h>
#include <unistd.h>
#endif
#include <chrono>
#include <atomic>
#include <string>
#include <cstring>
#include <algorithm>
namespace {
#ifdef _WIN32
using Socket=SOCKET;
constexpr Socket invalid=INVALID_SOCKET;
void dispose(Socket s){closesocket(s);}
#else
using Socket=int;
constexpr Socket invalid=-1;
void dispose(Socket s){close(s);}
#endif
struct Owned {
 Socket fd;
 ~Owned(){if(fd!=invalid)dispose(fd);}
};
using Clock=std::chrono::steady_clock;
std::atomic<Socket> pending{invalid};
std::atomic<unsigned> generation{0};
bool readable(Socket s){
#ifndef _WIN32
 if(s>=FD_SETSIZE)return false;
#endif
 fd_set set;FD_ZERO(&set);FD_SET(s,&set);
 timeval tv{0,100000};
 return select(int(s+1),&set,nullptr,nullptr,&tv)>0;
}
std::string parse(const std::string& request,const std::string& state){
 const std::string start="GET /callback?";
 auto end=request.find(" HTTP/1.");
 if(request.compare(0,start.size(),start)!=0||end==std::string::npos||end<=start.size())return {};
 auto headers=request.substr(request.find("\r\n")+2);
 std::transform(headers.begin(),headers.end(),headers.begin(),[](unsigned char ch){return char(std::tolower(ch));});
 if(("\r\n"+headers).find("\r\nhost: 127.0.0.1:48638\r\n")==std::string::npos)return {};
 const auto query=request.substr(start.size(),end-start.size());
 const auto params="&"+query+"&";
 if(params.find("&state="+state+"&")==std::string::npos||
    params.find("&state=")!=params.rfind("&state="))return {};
 const bool code=params.find("&code=")!=std::string::npos;
 const bool error=params.find("&error=")!=std::string::npos;
 if(code==error||params.find("&code=")!=params.rfind("&code="))return {};
 return query;
}
}
extern "C" void tempoCancel(){
 generation.fetch_add(1);
 Owned old{pending.exchange(invalid)};
}
extern "C" int tempoListen(){
 tempoCancel();
 Owned server{socket(AF_INET,SOCK_STREAM,IPPROTO_TCP)};
 if(server.fd==invalid)return 0;
 int yes=1;
#ifdef _WIN32
 if(setsockopt(server.fd,SOL_SOCKET,SO_EXCLUSIVEADDRUSE,(char*)&yes,sizeof(yes)))return 0;
#else
 if(server.fd>=FD_SETSIZE)return 0;
 setsockopt(server.fd,SOL_SOCKET,SO_REUSEADDR,&yes,sizeof(yes));
#endif
 sockaddr_in address{};address.sin_family=AF_INET;
 address.sin_addr.s_addr=htonl(INADDR_LOOPBACK);address.sin_port=htons(48638);
 if(bind(server.fd,(sockaddr*)&address,sizeof(address))||listen(server.fd,5))return 0;
 pending.store(server.fd);server.fd=invalid;
 return 1;
}
extern "C" int tempoWait(const char* challenge,char* out){
 const unsigned current=generation.load();
 Owned server{pending.exchange(invalid)};
 if(server.fd==invalid||!challenge||std::strlen(challenge)!=32)return 409;
 const auto until=Clock::now()+std::chrono::minutes(5);
 while(current==generation.load()&&Clock::now()<until){
  if(!readable(server.fd))continue;
  Owned client{accept(server.fd,nullptr,nullptr)};
  if(client.fd==invalid)continue;
#ifndef _WIN32
  if(client.fd>=FD_SETSIZE)continue;
  int yes=1;setsockopt(client.fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof(yes));
#endif
  std::string request;
  auto deadline=Clock::now()+std::chrono::seconds(2);
  while(current==generation.load()&&Clock::now()<deadline&&request.size()<16384){
   if(!readable(client.fd))continue;
   char bytes[2048];
   int count=recv(client.fd,bytes,sizeof(bytes),0);
   if(count<=0)break;
   request.append(bytes,count);
   if(request.find("\r\n\r\n")!=std::string::npos)break;
  }
  if(current!=generation.load())break;
  const auto query=request.find("\r\n\r\n")!=std::string::npos?parse(request,challenge):std::string();
  const bool valid=!query.empty()&&query.size()<8192;
  const std::string body=valid?"Ответ Яндекса получен. Вернитесь в Tempo. Эту вкладку можно закрыть.":"Запрос не распознан. Начните вход в Tempo заново.";
  const std::string response=std::string("HTTP/1.1 ")+(valid?"200 OK":"400 Bad Request")+
   "\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'\r\nConnection: close\r\nContent-Length: "+std::to_string(body.size())+"\r\n\r\n"+body;
  send(client.fd,response.data(),int(response.size()),0);
  if(valid){std::memcpy(out,query.c_str(),query.size()+1);return 200;}
 }
 return current==generation.load()?408:499;
}
